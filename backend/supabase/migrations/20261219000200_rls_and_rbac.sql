create function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members as org_member
    where org_member.organization_id = target_org_id
      and org_member.user_id = auth.uid()
      and org_member.status = 'active'
  );
$$;

create function public.has_org_role(
  target_org_id uuid,
  allowed_roles public.organization_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members as org_member
    where org_member.organization_id = target_org_id
      and org_member.user_id = auth.uid()
      and org_member.status = 'active'
      and org_member.role = any (allowed_roles)
  );
$$;

create function public.can_manage_org_member(target_org_id uuid, target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and auth.uid() <> target_user_id
    and exists (
      select 1
      from public.organization_members as actor
      join public.organization_members as target
        on target.organization_id = actor.organization_id
      where actor.organization_id = target_org_id
        and target.organization_id = target_org_id
        and actor.user_id = auth.uid()
        and target.user_id = target_user_id
        and actor.status = 'active'
        and actor.role in ('super_admin', 'admin')
        and (actor.role = 'super_admin' or target.role <> 'super_admin')
    );
$$;

create function public.can_assign_org_role(
  target_org_id uuid,
  requested_role public.organization_role
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members as actor
    where actor.organization_id = target_org_id
      and actor.user_id = auth.uid()
      and actor.status = 'active'
      and (
        actor.role = 'super_admin'
        or (
          actor.role = 'admin'
          and requested_role in ('admin', 'staff', 'user')
        )
      )
  );
$$;

create function public.accept_organization_invitations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted_count integer;
begin
  if auth.uid() is null then
    raise exception 'An authenticated user is required';
  end if;

  with accepted as (
    update public.organization_members
    set status = 'active',
        joined_at = coalesce(joined_at, now())
    where user_id = auth.uid()
      and status = 'invited'
    returning organization_id, user_id
  )
  insert into public.activity_logs (organization_id, actor_id, action, entity_type, entity_id)
  select organization_id, auth.uid(), 'member_joined', 'organization_member', user_id
  from accepted;
  get diagnostics accepted_count = row_count;

  return accepted_count;
end;
$$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.has_org_role(uuid, public.organization_role[]) from public;
revoke all on function public.can_manage_org_member(uuid, uuid) from public;
revoke all on function public.can_assign_org_role(uuid, public.organization_role) from public;
revoke all on function public.accept_organization_invitations() from public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, public.organization_role[]) to authenticated;
grant execute on function public.can_manage_org_member(uuid, uuid) to authenticated;
grant execute on function public.can_assign_org_role(uuid, public.organization_role) to authenticated;
grant execute on function public.accept_organization_invitations() to authenticated;

create function public.prevent_tenant_transfer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id <> old.organization_id then
    raise exception 'A record cannot be moved between organizations';
  end if;
  return new;
end;
$$;

create function public.prevent_profile_identity_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id then
    raise exception 'A profile cannot be reassigned to another user';
  end if;
  return new;
end;
$$;

create function public.prevent_membership_identity_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id
    or new.organization_id <> old.organization_id
    or new.user_id <> old.user_id then
    raise exception 'An organization membership cannot be moved to another user or organization';
  end if;
  return new;
end;
$$;

create function public.prevent_notification_content_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id
    or new.organization_id <> old.organization_id
    or new.user_id <> old.user_id
    or new.title <> old.title
    or new.body <> old.body
    or new.href is distinct from old.href
    or new.created_at <> old.created_at then
    raise exception 'Notification content is immutable';
  end if;
  return new;
end;
$$;

create function public.prevent_last_active_super_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_organization_id uuid;
  removes_active_owner boolean;
  active_owner_count integer;
begin
  if tg_op = 'DELETE' then
    target_organization_id := old.organization_id;
    removes_active_owner := old.role = 'super_admin' and old.status = 'active';
  else
    target_organization_id := old.organization_id;
    removes_active_owner :=
      old.role = 'super_admin'
      and old.status = 'active'
      and (new.role <> 'super_admin' or new.status <> 'active');
  end if;

  if removes_active_owner then
    perform 1
    from public.organizations
    where id = target_organization_id
    for update;

    select count(*)
    into active_owner_count
    from public.organization_members
    where organization_id = target_organization_id
      and role = 'super_admin'
      and status = 'active';

    if active_owner_count <= 1 then
      raise exception 'The organization must keep at least one active super admin';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger business_records_prevent_tenant_transfer
before update on public.business_records
for each row execute function public.prevent_tenant_transfer();

create trigger transactions_prevent_tenant_transfer
before update on public.transactions
for each row execute function public.prevent_tenant_transfer();

create trigger profiles_prevent_identity_change
before update on public.profiles
for each row execute function public.prevent_profile_identity_change();

create trigger organization_members_prevent_identity_change
before update on public.organization_members
for each row execute function public.prevent_membership_identity_change();

create trigger notifications_prevent_content_change
before update on public.notifications
for each row execute function public.prevent_notification_content_change();

create trigger organization_members_prevent_last_owner_update
before update on public.organization_members
for each row execute function public.prevent_last_active_super_admin_removal();

create trigger organization_members_prevent_last_owner_delete
before delete on public.organization_members
for each row execute function public.prevent_last_active_super_admin_removal();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.business_records enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

revoke all on
  public.profiles,
  public.organizations,
  public.organization_members,
  public.business_records,
  public.transactions,
  public.notifications,
  public.activity_logs
from anon;
grant select, insert, update, delete on
  public.profiles,
  public.organizations,
  public.organization_members,
  public.business_records,
  public.transactions,
  public.notifications,
  public.activity_logs
to authenticated;
grant all on
  public.profiles,
  public.organizations,
  public.organization_members,
  public.business_records,
  public.transactions,
  public.notifications,
  public.activity_logs
to service_role;

create policy profiles_select_self_or_org_managers
on public.profiles for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.organization_members as target
    where target.user_id = profiles.user_id
      and public.has_org_role(
        target.organization_id,
        array['super_admin', 'admin']::public.organization_role[]
      )
  )
);

create policy profiles_update_self_or_org_managers
on public.profiles for update to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.organization_members as target
    where target.user_id = profiles.user_id
      and public.can_manage_org_member(target.organization_id, target.user_id)
  )
)
with check (
  user_id = auth.uid()
  or exists (
    select 1
    from public.organization_members as target
    where target.user_id = profiles.user_id
      and public.can_manage_org_member(target.organization_id, target.user_id)
  )
);

create policy organizations_select_members
on public.organizations for select to authenticated
using (public.is_org_member(id));

create policy organizations_update_super_admin
on public.organizations for update to authenticated
using (public.has_org_role(id, array['super_admin']::public.organization_role[]))
with check (public.has_org_role(id, array['super_admin']::public.organization_role[]));

create policy organization_members_select_self_or_managers
on public.organization_members for select to authenticated
using (
  user_id = auth.uid()
  or public.has_org_role(
    organization_id,
    array['super_admin', 'admin']::public.organization_role[]
  )
);

create policy organization_members_insert_managers
on public.organization_members for insert to authenticated
with check (
  user_id <> auth.uid()
  and public.is_org_member(organization_id)
  and public.can_assign_org_role(organization_id, role)
);

create policy organization_members_update_managers
on public.organization_members for update to authenticated
using (public.can_manage_org_member(organization_id, user_id))
with check (
  public.can_manage_org_member(organization_id, user_id)
  and public.can_assign_org_role(organization_id, role)
);

create policy organization_members_delete_managers
on public.organization_members for delete to authenticated
using (public.can_manage_org_member(organization_id, user_id));

create policy business_records_select_org
on public.business_records for select to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy business_records_insert_org
on public.business_records for insert to authenticated
with check (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy business_records_update_org
on public.business_records for update to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
)
with check (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy business_records_delete_org
on public.business_records for delete to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy transactions_select_org
on public.transactions for select to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy transactions_insert_org
on public.transactions for insert to authenticated
with check (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy transactions_update_org
on public.transactions for update to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
)
with check (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy transactions_delete_org
on public.transactions for delete to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin', 'staff']::public.organization_role[]
    )
    or created_by = auth.uid()
  )
);

create policy notifications_select_own
on public.notifications for select to authenticated
using (user_id = auth.uid() and public.is_org_member(organization_id));

create policy notifications_update_own
on public.notifications for update to authenticated
using (user_id = auth.uid() and public.is_org_member(organization_id))
with check (user_id = auth.uid() and public.is_org_member(organization_id));

create policy notifications_delete_own
on public.notifications for delete to authenticated
using (user_id = auth.uid() and public.is_org_member(organization_id));

create policy activity_logs_select_org
on public.activity_logs for select to authenticated
using (
  public.is_org_member(organization_id)
  and (
    public.has_org_role(
      organization_id,
      array['super_admin', 'admin']::public.organization_role[]
    )
    or actor_id = auth.uid()
  )
);

create policy activity_logs_insert_org
on public.activity_logs for insert to authenticated
with check (
  actor_id = auth.uid()
  and public.is_org_member(organization_id)
  and public.has_org_role(
    organization_id,
    array['super_admin', 'admin', 'staff']::public.organization_role[]
  )
);
