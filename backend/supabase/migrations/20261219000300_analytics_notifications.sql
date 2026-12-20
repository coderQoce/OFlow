create function public.get_analytics_series(
  target_org_id uuid,
  start_date date,
  end_date date
)
returns table (
  month_start date,
  revenue numeric,
  transaction_count bigint,
  new_users bigint,
  activity_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    months.period::date as month_start,
    coalesce((
      select sum(txn.amount)
      from public.transactions as txn
      where txn.organization_id = target_org_id
        and txn.status = 'completed'
        and txn.currency = 'USD'
        and txn.occurred_at >= (greatest(months.period, start_date::timestamp) at time zone 'UTC')
        and txn.occurred_at < (least(months.period + interval '1 month', (end_date + 1)::timestamp) at time zone 'UTC')
    ), 0)::numeric as revenue,
    (
      select count(*)
      from public.transactions as txn
      where txn.organization_id = target_org_id
        and txn.occurred_at >= (greatest(months.period, start_date::timestamp) at time zone 'UTC')
        and txn.occurred_at < (least(months.period + interval '1 month', (end_date + 1)::timestamp) at time zone 'UTC')
    )::bigint as transaction_count,
    (
      select count(*)
      from public.organization_members as org_member
      where org_member.organization_id = target_org_id
        and org_member.joined_at is not null
        and org_member.joined_at >= (greatest(months.period, start_date::timestamp) at time zone 'UTC')
        and org_member.joined_at < (least(months.period + interval '1 month', (end_date + 1)::timestamp) at time zone 'UTC')
    )::bigint as new_users,
    (
      select count(*)
      from public.activity_logs as activity
      where activity.organization_id = target_org_id
        and activity.created_at >= (greatest(months.period, start_date::timestamp) at time zone 'UTC')
        and activity.created_at < (least(months.period + interval '1 month', (end_date + 1)::timestamp) at time zone 'UTC')
    )::bigint as activity_count
  from pg_catalog.generate_series(
    pg_catalog.date_trunc('month', start_date::timestamp),
    pg_catalog.date_trunc('month', end_date::timestamp),
    interval '1 month'
  ) as months(period)
  where public.is_org_member(target_org_id)
  order by months.period;
$$;

revoke all on function public.get_analytics_series(uuid, date, date) from public;
grant execute on function public.get_analytics_series(uuid, date, date) to authenticated;

create function public.get_dashboard_metrics(target_org_id uuid)
returns table (
  total_revenue numeric,
  active_members bigint,
  transaction_total bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce((
      select sum(txn.amount)
      from public.transactions as txn
      where txn.organization_id = target_org_id
        and txn.status = 'completed'
        and txn.currency = 'USD'
    ), 0)::numeric,
    (
      select count(*)
      from public.organization_members as org_member
      where org_member.organization_id = target_org_id
        and org_member.status = 'active'
    )::bigint,
    (
      select count(*)
      from public.transactions as txn
      where txn.organization_id = target_org_id
    )::bigint
  where public.is_org_member(target_org_id);
$$;

revoke all on function public.get_dashboard_metrics(uuid) from public;
grant execute on function public.get_dashboard_metrics(uuid) to authenticated;

create function public.notify_organization_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  organization_name text;
begin
  select organization.name
  into organization_name
  from public.organizations as organization
  where organization.id = new.organization_id;

  if tg_op = 'INSERT' then
    insert into public.notifications (organization_id, user_id, title, body, href)
    values (
      new.organization_id,
      new.user_id,
      case when new.status = 'invited' then 'You have a workspace invitation' else 'You were added to a workspace' end,
      case
        when new.status = 'invited'
          then 'You have been invited to join ' || coalesce(organization_name, 'a workspace') || '.'
        else 'You have been added to ' || coalesce(organization_name, 'a workspace') || '.'
      end,
      '/dashboard'
    );
    return new;
  end if;

  if new.role is distinct from old.role then
    insert into public.notifications (organization_id, user_id, title, body, href)
    values (
      new.organization_id,
      new.user_id,
      'Your workspace role changed',
      'Your role in ' || coalesce(organization_name, 'your workspace') || ' is now ' || replace(new.role::text, '_', ' ') || '.',
      '/dashboard'
    );
  end if;

  if old.status = 'invited' and new.status = 'active' then
    insert into public.notifications (organization_id, user_id, title, body, href)
    select
      new.organization_id,
      org_member.user_id,
      'A new member joined',
      coalesce(profile.full_name, 'A teammate') || ' joined ' || coalesce(organization_name, 'your workspace') || '.',
      '/users'
    from public.organization_members as org_member
    left join public.profiles as profile on profile.user_id = new.user_id
    where org_member.organization_id = new.organization_id
      and org_member.status = 'active'
      and org_member.role in ('super_admin', 'admin')
      and org_member.user_id <> new.user_id;
  end if;

  if old.status = 'active' and new.status = 'deactivated' then
    insert into public.notifications (organization_id, user_id, title, body, href)
    values (new.organization_id, new.user_id, 'Workspace access paused', 'Your access to this workspace has been deactivated.', '/dashboard');
  elsif old.status = 'deactivated' and new.status = 'active' then
    insert into public.notifications (organization_id, user_id, title, body, href)
    values (new.organization_id, new.user_id, 'Workspace access restored', 'Your access to this workspace has been reactivated.', '/dashboard');
  end if;

  return new;
end;
$$;

create trigger organization_members_notify_insert
after insert on public.organization_members
for each row execute function public.notify_organization_member_change();

create trigger organization_members_notify_update
after update of role, status on public.organization_members
for each row execute function public.notify_organization_member_change();
