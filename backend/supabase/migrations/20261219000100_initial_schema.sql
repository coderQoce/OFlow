create extension if not exists pgcrypto with schema extensions;

create type public.organization_role as enum (
  'super_admin',
  'admin',
  'staff',
  'user'
);

create type public.member_status as enum (
  'active',
  'invited',
  'deactivated'
);

create type public.business_record_status as enum (
  'open',
  'in_progress',
  'completed',
  'archived'
);

create type public.transaction_status as enum (
  'pending',
  'completed',
  'failed',
  'refunded'
);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.organization_role not null default 'user',
  status public.member_status not null default 'active',
  invited_at timestamptz,
  joined_at timestamptz default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_members_org_user_key unique (organization_id, user_id)
);

create table public.business_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  slug text not null,
  name text not null check (length(trim(name)) between 1 and 200),
  record_type text not null check (length(trim(record_type)) between 1 and 80),
  status public.business_record_status not null default 'open',
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  description text not null default '',
  due_date date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_records_org_slug_key unique (organization_id, slug),
  constraint business_records_org_id_key unique (organization_id, id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  business_record_id uuid,
  external_id text,
  customer_name text not null default '',
  description text not null,
  category text not null default 'general',
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status public.transaction_status not null default 'completed',
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_org_external_key unique (organization_id, external_id),
  constraint transactions_business_record_org_fk
    foreign key (organization_id, business_record_id)
    references public.business_records (organization_id, id)
    on delete restrict
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null default '',
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (length(trim(action)) between 1 and 120),
  entity_type text not null check (length(trim(entity_type)) between 1 and 80),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index profiles_created_at_idx on public.profiles (created_at desc);
create index profiles_email_idx on public.profiles (email);
create index organizations_created_at_idx on public.organizations (created_at desc);
create index organization_members_user_status_idx on public.organization_members (user_id, status);
create index organization_members_org_role_idx on public.organization_members (organization_id, role);
create index organization_members_org_status_idx on public.organization_members (organization_id, status);
create index organization_members_created_at_idx on public.organization_members (created_at desc);
create index organization_members_org_joined_at_idx on public.organization_members (organization_id, joined_at desc);
create index business_records_org_created_at_idx on public.business_records (organization_id, created_at desc);
create index business_records_org_status_idx on public.business_records (organization_id, status);
create index business_records_org_type_idx on public.business_records (organization_id, record_type);
create index business_records_org_due_date_idx on public.business_records (organization_id, due_date);
create index transactions_org_occurred_at_idx on public.transactions (organization_id, occurred_at desc);
create index transactions_org_created_at_idx on public.transactions (organization_id, created_at desc);
create index transactions_org_status_idx on public.transactions (organization_id, status);
create index transactions_org_category_idx on public.transactions (organization_id, category);
create index transactions_org_status_currency_date_idx
  on public.transactions (organization_id, status, currency, occurred_at desc);
create index notifications_org_user_created_at_idx on public.notifications (organization_id, user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;
create index activity_logs_org_created_at_idx on public.activity_logs (organization_id, created_at desc);
create index activity_logs_org_action_created_at_idx on public.activity_logs (organization_id, action, created_at desc);
create index activity_logs_org_entity_idx on public.activity_logs (organization_id, entity_type, entity_id);
create index activity_logs_actor_created_at_idx on public.activity_logs (actor_id, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger organizations_set_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

create trigger organization_members_set_updated_at
before update on public.organization_members
for each row execute function public.set_updated_at();

create trigger business_records_set_updated_at
before update on public.business_records
for each row execute function public.set_updated_at();

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

create trigger notifications_set_updated_at
before update on public.notifications
for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_organization_id uuid;
  organization_name text;
  organization_slug text;
begin
  insert into public.profiles (user_id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  );

  organization_name := nullif(trim(new.raw_user_meta_data ->> 'organization_name'), '');
  organization_slug := nullif(lower(trim(new.raw_user_meta_data ->> 'organization_slug')), '');

  if organization_name is not null and organization_slug is not null then
    insert into public.organizations (name, slug, created_by)
    values (organization_name, organization_slug, new.id)
    returning id into new_organization_id;

    insert into public.organization_members (organization_id, user_id, role, status)
    values (new_organization_id, new.id, 'super_admin', 'active');
  end if;

  return new;
end;
$$;

insert into public.profiles (user_id, email, full_name, avatar_url)
select
  users.id,
  users.email,
  coalesce(users.raw_user_meta_data ->> 'full_name', ''),
  users.raw_user_meta_data ->> 'avatar_url'
from auth.users as users
on conflict (user_id) do update
set email = excluded.email,
    full_name = excluded.full_name,
    avatar_url = excluded.avatar_url;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create function public.handle_updated_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email,
      full_name = coalesce(new.raw_user_meta_data ->> 'full_name', ''),
      avatar_url = new.raw_user_meta_data ->> 'avatar_url'
  where user_id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_updated
after update of email, raw_user_meta_data on auth.users
for each row
when (
  old.email is distinct from new.email
  or old.raw_user_meta_data is distinct from new.raw_user_meta_data
)
execute function public.handle_updated_user();

create function public.create_organization_for_current_user(
  organization_name text,
  organization_slug text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_organization_id uuid;
begin
  if auth.uid() is null then
    raise exception 'An authenticated user is required';
  end if;

  insert into public.organizations (name, slug, created_by)
  values (trim(organization_name), lower(trim(organization_slug)), auth.uid())
  returning id into new_organization_id;

  insert into public.organization_members (organization_id, user_id, role, status)
  values (new_organization_id, auth.uid(), 'super_admin', 'active');

  return new_organization_id;
end;
$$;

revoke all on function public.create_organization_for_current_user(text, text) from public;
grant execute on function public.create_organization_for_current_user(text, text) to authenticated;

