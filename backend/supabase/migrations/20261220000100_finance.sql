create type public.finance_transaction_type as enum ('income', 'expense');
create type public.finance_invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'void');
create type public.finance_invoice_email_status as enum ('sent', 'failed');
create type public.finance_invoice_email_type as enum ('initial', 'reminder');
create type public.finance_project_status as enum ('planned', 'active', 'on_hold', 'completed', 'cancelled');
create type public.finance_payroll_status as enum ('planned', 'paid', 'void');
create type public.finance_recurring_cadence as enum ('weekly', 'monthly', 'quarterly', 'yearly');

alter table public.organizations
  add column currency text not null default 'USD'
  constraint organizations_currency_usd_check check (currency = 'USD');

create function public.prevent_organization_currency_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.currency <> 'USD' or new.currency is distinct from old.currency then
    raise exception 'OFlow organizations use USD and their currency cannot be changed';
  end if;
  return new;
end;
$$;

create trigger organizations_currency_locked
before update of currency on public.organizations
for each row execute function public.prevent_organization_currency_change();

create table public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  type public.finance_transaction_type not null,
  color text not null default '#6366f1' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_categories_org_name_type_key unique (organization_id, name, type),
  constraint finance_categories_org_id_key unique (organization_id, id)
);

create table public.finance_clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 160),
  billing_email text,
  phone text,
  address text not null default '',
  notes text not null default '',
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_clients_org_name_key unique (organization_id, name),
  constraint finance_clients_org_id_key unique (organization_id, id)
);

create table public.finance_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  client_id uuid,
  name text not null check (length(trim(name)) between 1 and 160),
  budget_minor bigint not null default 0 check (budget_minor between 0 and 9007199254740991),
  status public.finance_project_status not null default 'planned',
  linked_repo_names text[] not null default '{}',
  description text not null default '',
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_projects_org_name_key unique (organization_id, name),
  constraint finance_projects_org_id_key unique (organization_id, id),
  constraint finance_projects_client_org_fk
    foreign key (organization_id, client_id)
    references public.finance_clients (organization_id, id)
    on delete restrict,
  constraint finance_projects_repo_names_check check (cardinality(linked_repo_names) <= 20)
);

create table public.finance_project_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  project_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_project_members_org_project_user_key unique (organization_id, project_id, user_id),
  constraint finance_project_members_org_id_key unique (organization_id, id),
  constraint finance_project_members_project_org_fk
    foreign key (organization_id, project_id)
    references public.finance_projects (organization_id, id)
    on delete cascade
);

create table public.finance_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  invoice_number text not null check (length(trim(invoice_number)) between 1 and 40),
  status public.finance_invoice_status not null default 'draft',
  currency text not null default 'USD' check (currency = 'USD'),
  issue_date date not null default current_date,
  due_date date not null,
  subtotal_minor bigint not null default 0 check (subtotal_minor between 0 and 9007199254740991),
  tax_minor bigint not null default 0 check (tax_minor between 0 and 9007199254740991),
  total_minor bigint not null default 0 check (total_minor between 0 and 9007199254740991),
  paid_transaction_id uuid,
  notes text not null default '',
  paid_at timestamptz,
  public_token_hash text,
  public_token_expires_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_invoices_org_number_key unique (organization_id, invoice_number),
  constraint finance_invoices_org_id_key unique (organization_id, id),
  constraint finance_invoices_client_org_fk
    foreign key (organization_id, client_id)
    references public.finance_clients (organization_id, id)
    on delete restrict,
  constraint finance_invoices_project_org_fk
    foreign key (organization_id, project_id)
    references public.finance_projects (organization_id, id)
    on delete restrict,
  constraint finance_invoices_public_token_hash_key unique (public_token_hash),
  constraint finance_invoices_public_token_pair_check check (
    (public_token_hash is null and public_token_expires_at is null)
    or (public_token_hash is not null and public_token_expires_at is not null)
  ),
  constraint finance_invoices_due_date_check check (due_date >= issue_date)
);

create table public.finance_invoice_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null,
  description text not null check (length(trim(description)) between 1 and 240),
  quantity integer not null default 1 check (quantity between 1 and 100000),
  unit_amount_minor bigint not null,
  line_total_minor bigint generated always as (quantity::bigint * unit_amount_minor) stored,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_invoice_items_amount_safe_check
    check (unit_amount_minor between 0 and 9007199254740991 / quantity),
  constraint finance_invoice_items_org_id_key unique (organization_id, id),
  constraint finance_invoice_items_invoice_org_fk
    foreign key (organization_id, invoice_id)
    references public.finance_invoices (organization_id, id)
    on delete cascade
);

create table public.finance_invoice_emails (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null,
  recipient text not null check (length(trim(recipient)) between 3 and 320),
  subject text not null check (length(trim(subject)) between 1 and 200),
  status public.finance_invoice_email_status not null,
  provider_message_id text,
  sent_at timestamptz,
  type public.finance_invoice_email_type not null,
  error_message text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_invoice_emails_org_id_key unique (organization_id, id),
  constraint finance_invoice_emails_invoice_org_fk
    foreign key (organization_id, invoice_id)
    references public.finance_invoices (organization_id, id)
    on delete restrict
);

create table public.finance_payroll_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_minor bigint not null check (amount_minor between 0 and 9007199254740991),
  currency text not null default 'USD' check (currency = 'USD'),
  period_start date not null,
  period_end date not null,
  paid_on date,
  status public.finance_payroll_status not null default 'planned',
  notes text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_payroll_entries_org_id_key unique (organization_id, id),
  constraint finance_payroll_entries_period_check check (period_end >= period_start)
);

create table public.finance_budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category_id uuid,
  name text not null check (length(trim(name)) between 1 and 120),
  period_start date not null,
  period_end date not null,
  planned_minor bigint not null check (planned_minor between 0 and 9007199254740991),
  currency text not null default 'USD' check (currency = 'USD'),
  notes text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_budgets_org_id_key unique (organization_id, id),
  constraint finance_budgets_org_name_period_key unique (organization_id, name, period_start),
  constraint finance_budgets_period_check check (period_end >= period_start),
  constraint finance_budgets_category_org_fk
    foreign key (organization_id, category_id)
    references public.finance_categories (organization_id, id)
    on delete restrict
);

create table public.finance_recurring_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  type public.finance_transaction_type not null,
  category_id uuid,
  client_id uuid,
  project_id uuid,
  description text not null check (length(trim(description)) between 1 and 240),
  amount_minor bigint not null check (amount_minor between 1 and 9007199254740991),
  currency text not null default 'USD' check (currency = 'USD'),
  cadence public.finance_recurring_cadence not null,
  next_run_on date not null,
  end_on date,
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finance_recurring_rules_org_id_key unique (organization_id, id),
  constraint finance_recurring_rules_end_date_check check (end_on is null or end_on >= next_run_on),
  constraint finance_recurring_rules_category_org_fk
    foreign key (organization_id, category_id)
    references public.finance_categories (organization_id, id)
    on delete restrict,
  constraint finance_recurring_rules_client_org_fk
    foreign key (organization_id, client_id)
    references public.finance_clients (organization_id, id)
    on delete restrict,
  constraint finance_recurring_rules_project_org_fk
    foreign key (organization_id, project_id)
    references public.finance_projects (organization_id, id)
    on delete restrict
);

alter table public.transactions
  add column type public.finance_transaction_type not null default 'income',
  add column category_id uuid,
  add column client_id uuid,
  add column project_id uuid,
  add column invoice_id uuid,
  add column amount_minor bigint,
  add column occurred_on date,
  add column notes text not null default '',
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users (id) on delete set null,
  add column deletion_reason text,
  add column change_reason text;

update public.transactions
set amount_minor = round(amount * 100)::bigint,
    occurred_on = (occurred_at at time zone 'UTC')::date,
    status = case when status = 'refunded' then 'failed'::public.transaction_status else status end;

alter table public.transactions
  alter column amount_minor set not null,
  alter column amount drop not null,
  alter column occurred_on set not null,
  alter column occurred_on set default current_date,
  add constraint transactions_currency_usd_check check (currency = 'USD'),
  add constraint transactions_status_finance_check check (status::text in ('pending', 'completed', 'failed')),
  add constraint transactions_amount_minor_nonnegative_check check (amount_minor between 0 and 9007199254740991),
  add constraint transactions_deletion_reason_check check (
    (deleted_at is null and deletion_reason is null)
    or (deleted_at is not null and nullif(trim(deletion_reason), '') is not null)
  ),
  add constraint transactions_org_id_key unique (organization_id, id),
  add constraint transactions_category_org_fk
    foreign key (organization_id, category_id)
    references public.finance_categories (organization_id, id)
    on delete restrict,
  add constraint transactions_client_org_fk
    foreign key (organization_id, client_id)
    references public.finance_clients (organization_id, id)
    on delete restrict,
  add constraint transactions_project_org_fk
    foreign key (organization_id, project_id)
    references public.finance_projects (organization_id, id)
    on delete restrict;

alter table public.transactions
  add constraint finance_invoices_paid_transaction_org_fk
  foreign key (organization_id, invoice_id)
  references public.finance_invoices (organization_id, id)
  on delete restrict;

alter table public.finance_invoices
  add constraint finance_invoices_paid_transaction_fk
  foreign key (organization_id, paid_transaction_id)
  references public.transactions (organization_id, id)
  on delete restrict;

create index finance_categories_org_created_idx on public.finance_categories (organization_id, created_at desc);
create index finance_categories_org_type_name_idx on public.finance_categories (organization_id, type, name);
create index finance_clients_org_created_idx on public.finance_clients (organization_id, created_at desc);
create index finance_clients_org_name_idx on public.finance_clients (organization_id, name);
create index finance_projects_org_created_idx on public.finance_projects (organization_id, created_at desc);
create index finance_projects_org_status_idx on public.finance_projects (organization_id, status);
create index finance_projects_org_client_idx on public.finance_projects (organization_id, client_id);
create index finance_project_members_org_user_idx on public.finance_project_members (organization_id, user_id);
create index finance_project_members_project_idx on public.finance_project_members (organization_id, project_id);
create index finance_invoices_org_created_idx on public.finance_invoices (organization_id, created_at desc);
create index finance_invoices_org_status_due_idx on public.finance_invoices (organization_id, status, due_date);
create index finance_invoices_org_client_idx on public.finance_invoices (organization_id, client_id);
create index finance_invoice_items_invoice_idx on public.finance_invoice_items (organization_id, invoice_id, position);
create index finance_invoice_emails_org_created_idx on public.finance_invoice_emails (organization_id, created_at desc);
create index finance_invoice_emails_invoice_idx on public.finance_invoice_emails (organization_id, invoice_id, created_at desc);
create index finance_payroll_org_period_idx on public.finance_payroll_entries (organization_id, period_start desc);
create index finance_payroll_org_user_period_idx on public.finance_payroll_entries (organization_id, user_id, period_start desc);
create index finance_budgets_org_period_idx on public.finance_budgets (organization_id, period_start, period_end);
create index finance_budgets_org_category_idx on public.finance_budgets (organization_id, category_id);
create index finance_recurring_org_due_idx on public.finance_recurring_rules (organization_id, next_run_on) where is_active;
create index transactions_org_type_date_idx on public.transactions (organization_id, type, occurred_on desc);
create index transactions_org_client_idx on public.transactions (organization_id, client_id, occurred_on desc);
create index transactions_org_project_idx on public.transactions (organization_id, project_id, occurred_on desc);
create index transactions_org_category_id_idx on public.transactions (organization_id, category_id, occurred_on desc);
create index transactions_org_invoice_idx on public.transactions (organization_id, invoice_id);
create index transactions_org_not_deleted_idx on public.transactions (organization_id, occurred_on desc) where deleted_at is null;

create trigger finance_categories_set_updated_at before update on public.finance_categories
for each row execute function public.set_updated_at();
create trigger finance_clients_set_updated_at before update on public.finance_clients
for each row execute function public.set_updated_at();
create trigger finance_projects_set_updated_at before update on public.finance_projects
for each row execute function public.set_updated_at();
create trigger finance_project_members_set_updated_at before update on public.finance_project_members
for each row execute function public.set_updated_at();
create trigger finance_invoices_set_updated_at before update on public.finance_invoices
for each row execute function public.set_updated_at();
create trigger finance_invoice_items_set_updated_at before update on public.finance_invoice_items
for each row execute function public.set_updated_at();
create trigger finance_invoice_emails_set_updated_at before update on public.finance_invoice_emails
for each row execute function public.set_updated_at();
create trigger finance_payroll_entries_set_updated_at before update on public.finance_payroll_entries
for each row execute function public.set_updated_at();
create trigger finance_budgets_set_updated_at before update on public.finance_budgets
for each row execute function public.set_updated_at();
create trigger finance_recurring_rules_set_updated_at before update on public.finance_recurring_rules
for each row execute function public.set_updated_at();

create function public.sync_transaction_minor_amount()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.amount_minor is null then
    if new.amount is null then
      raise exception 'amount_minor is required';
    end if;
    new.amount_minor := round(new.amount * 100)::bigint;
  end if;
  new.amount := new.amount_minor::numeric / 100;
  if new.occurred_on is null then
    new.occurred_on := (new.occurred_at at time zone 'UTC')::date;
  end if;
  new.occurred_at := new.occurred_on::timestamp at time zone 'UTC';
  return new;
end;
$$;

create trigger transactions_sync_minor_amount
before insert or update of amount, amount_minor, occurred_at, occurred_on on public.transactions
for each row execute function public.sync_transaction_minor_amount();

create function public.validate_finance_project_reference()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  project_client_id uuid;
begin
  if new.project_id is null then
    return new;
  end if;
  select project.client_id
  into project_client_id
  from public.finance_projects as project
  where project.organization_id = new.organization_id
    and project.id = new.project_id;
  if not found then
    raise exception 'The linked project is unavailable in this organization';
  end if;
  if new.client_id is not null
    and project_client_id is not null
    and project_client_id is distinct from new.client_id then
    raise exception 'The linked project belongs to a different client';
  end if;
  return new;
end;
$$;

create trigger transactions_validate_project_reference
before insert or update of organization_id, client_id, project_id on public.transactions
for each row execute function public.validate_finance_project_reference();
create trigger finance_invoices_validate_project_reference
before insert or update of organization_id, client_id, project_id on public.finance_invoices
for each row execute function public.validate_finance_project_reference();
create trigger finance_recurring_validate_project_reference
before insert or update of organization_id, client_id, project_id on public.finance_recurring_rules
for each row execute function public.validate_finance_project_reference();

create function public.guard_finance_transaction_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Transactions cannot be hard-deleted; use a reasoned soft-delete';
  end if;
  if old.deleted_at is not null and new.deleted_at is null then
    raise exception 'A soft-deleted transaction cannot be restored';
  end if;

  if new.deleted_at is distinct from old.deleted_at
    and new.deleted_at is not null
    and nullif(trim(new.deletion_reason), '') is null then
    raise exception 'A reason is required to soft-delete a transaction';
  end if;

  if old.status = 'completed' and (
    new.type is distinct from old.type
    or new.category_id is distinct from old.category_id
    or new.client_id is distinct from old.client_id
    or new.project_id is distinct from old.project_id
    or new.invoice_id is distinct from old.invoice_id
    or new.amount_minor is distinct from old.amount_minor
    or new.description is distinct from old.description
    or new.customer_name is distinct from old.customer_name
    or new.category is distinct from old.category
    or new.occurred_on is distinct from old.occurred_on
    or new.notes is distinct from old.notes
    or new.status is distinct from old.status
    or new.deleted_at is distinct from old.deleted_at
  ) and (
    nullif(trim(new.change_reason), '') is null
    or new.change_reason is not distinct from old.change_reason
  ) and new.deleted_at is null then
    raise exception 'A change reason is required to edit a completed transaction';
  end if;

  if new.organization_id is distinct from old.organization_id then
    raise exception 'A transaction cannot be moved between organizations';
  end if;
  return new;
end;
$$;

create trigger transactions_guard_finance_change
before update or delete on public.transactions
for each row execute function public.guard_finance_transaction_change();

create function public.audit_finance_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_org_id uuid;
  target_id uuid;
  actor uuid;
  change_action text;
  details jsonb;
  changed_fields jsonb;
begin
  target_org_id := coalesce(new.organization_id, old.organization_id);
  target_id := coalesce(new.id, old.id);
  actor := coalesce(
    auth.uid(),
    nullif(coalesce(to_jsonb(new)->>'created_by', to_jsonb(old)->>'created_by'), '')::uuid
  );
  change_action := lower(tg_table_name) || '_' || lower(tg_op);
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(new_field.key order by new_field.key), '[]'::jsonb)
    into changed_fields
    from jsonb_each(to_jsonb(new)) as new_field(key, value)
    left join jsonb_each(to_jsonb(old)) as old_field(key, value) using (key)
    where new_field.value is distinct from old_field.value
      and new_field.key not in ('updated_at', 'change_reason');
  else
    select coalesce(jsonb_agg(field.key order by field.key), '[]'::jsonb)
    into changed_fields
    from jsonb_object_keys(case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) as field(key)
    where field.key not in ('updated_at', 'created_at');
  end if;
  details := jsonb_build_object('operation', tg_op, 'changed_fields', changed_fields);
  if tg_table_name = 'transactions' then
    details := details || jsonb_build_object('change_reason', to_jsonb(new)->>'change_reason');
  end if;
  if tg_op = 'UPDATE' and tg_table_name = 'transactions' and new.deleted_at is not null and old.deleted_at is null then
    change_action := 'transaction_soft_deleted';
    details := details || jsonb_build_object('deletion_reason', new.deletion_reason);
  end if;
  insert into public.activity_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
  values (target_org_id, actor, change_action, tg_table_name, target_id, details);
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger transactions_audit_finance after insert or update on public.transactions
for each row execute function public.audit_finance_change();
create trigger finance_clients_audit after insert or update or delete on public.finance_clients
for each row execute function public.audit_finance_change();
create trigger finance_projects_audit after insert or update or delete on public.finance_projects
for each row execute function public.audit_finance_change();
create trigger finance_invoices_audit after insert or update or delete on public.finance_invoices
for each row execute function public.audit_finance_change();
create trigger finance_categories_audit after insert or update or delete on public.finance_categories
for each row execute function public.audit_finance_change();
create trigger finance_project_members_audit after insert or update or delete on public.finance_project_members
for each row execute function public.audit_finance_change();
create trigger finance_invoice_items_audit after insert or update or delete on public.finance_invoice_items
for each row execute function public.audit_finance_change();
create trigger finance_invoice_emails_audit after insert or update or delete on public.finance_invoice_emails
for each row execute function public.audit_finance_change();
create trigger finance_payroll_entries_audit after insert or update or delete on public.finance_payroll_entries
for each row execute function public.audit_finance_change();
create trigger finance_budgets_audit after insert or update or delete on public.finance_budgets
for each row execute function public.audit_finance_change();
create trigger finance_recurring_rules_audit after insert or update or delete on public.finance_recurring_rules
for each row execute function public.audit_finance_change();

create function public.recalculate_invoice_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_org_id uuid := coalesce(new.organization_id, old.organization_id);
  target_invoice_id uuid := coalesce(new.invoice_id, old.invoice_id);
begin
  update public.finance_invoices as invoice
  set subtotal_minor = coalesce((
        select sum(item.line_total_minor)
        from public.finance_invoice_items as item
        where item.organization_id = target_org_id
          and item.invoice_id = target_invoice_id
      ), 0),
      total_minor = coalesce((
        select sum(item.line_total_minor)
        from public.finance_invoice_items as item
        where item.organization_id = target_org_id
          and item.invoice_id = target_invoice_id
      ), 0) + invoice.tax_minor
  where invoice.organization_id = target_org_id
    and invoice.id = target_invoice_id
    and invoice.status = 'draft';
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger finance_invoice_items_recalculate
after insert or update or delete on public.finance_invoice_items
for each row execute function public.recalculate_invoice_totals();

create function public.guard_finance_invoice_item()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_org_id uuid := coalesce(new.organization_id, old.organization_id);
  target_invoice_id uuid := coalesce(new.invoice_id, old.invoice_id);
  invoice_status public.finance_invoice_status;
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.invoice_id is distinct from old.invoice_id
  ) then
    raise exception 'Invoice items cannot be moved between invoices or organizations';
  end if;
  select invoice.status
  into invoice_status
  from public.finance_invoices as invoice
  where invoice.organization_id = target_org_id and invoice.id = target_invoice_id;
  if tg_op = 'DELETE' and invoice_status is null then
    return old;
  end if;
  if invoice_status is distinct from 'draft' then
    raise exception 'Only draft invoices can have line items changed';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger finance_invoice_items_guard
before insert or update or delete on public.finance_invoice_items
for each row execute function public.guard_finance_invoice_item();

create function public.prevent_invoice_status_regression()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'Only draft invoices can be deleted';
    end if;
    return old;
  end if;
  if new.organization_id is distinct from old.organization_id then
    raise exception 'An invoice cannot be moved between organizations';
  end if;
  if old.status in ('paid', 'void') and new.status is distinct from old.status then
    raise exception 'Paid or void invoices cannot change status';
  end if;
  if old.status in ('paid', 'void') and (
    new.client_id is distinct from old.client_id
    or new.project_id is distinct from old.project_id
    or new.invoice_number is distinct from old.invoice_number
    or new.issue_date is distinct from old.issue_date
    or new.due_date is distinct from old.due_date
    or new.subtotal_minor is distinct from old.subtotal_minor
    or new.tax_minor is distinct from old.tax_minor
    or new.total_minor is distinct from old.total_minor
    or new.paid_transaction_id is distinct from old.paid_transaction_id
    or new.paid_at is distinct from old.paid_at
    or new.notes is distinct from old.notes
  ) then
    raise exception 'Paid or void invoices are immutable';
  end if;
  if old.status = 'draft' and new.status not in ('draft', 'sent', 'void') then
    raise exception 'Invalid invoice status transition';
  end if;
  if old.status = 'sent' and new.status not in ('sent', 'paid', 'overdue', 'void') then
    raise exception 'Invalid invoice status transition';
  end if;
  if old.status = 'overdue' and new.status not in ('overdue', 'paid', 'void') then
    raise exception 'Invalid invoice status transition';
  end if;
  if old.status <> 'draft' and (
    new.client_id is distinct from old.client_id
    or new.project_id is distinct from old.project_id
    or new.invoice_number is distinct from old.invoice_number
    or new.issue_date is distinct from old.issue_date
    or new.due_date is distinct from old.due_date
    or new.subtotal_minor is distinct from old.subtotal_minor
    or new.tax_minor is distinct from old.tax_minor
    or new.total_minor is distinct from old.total_minor
    or new.notes is distinct from old.notes
  ) then
    raise exception 'Only draft invoices can be edited';
  end if;
  if new.status = 'paid' and old.status is distinct from 'paid'
    and (new.paid_transaction_id is null or new.paid_at is null) then
    raise exception 'A paid invoice must reference its recorded payment';
  end if;
  return new;
end;
$$;

create trigger finance_invoices_guard_status
before update or delete on public.finance_invoices
for each row execute function public.prevent_invoice_status_regression();

create function public.save_finance_draft_invoice(
  target_org_id uuid,
  target_invoice_id uuid,
  target_client_id uuid,
  target_project_id uuid,
  target_invoice_number text,
  target_issue_date date,
  target_due_date date,
  target_tax_minor bigint,
  target_notes text,
  target_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  invoice_id uuid;
  invoice_status public.finance_invoice_status;
begin
  if not public.has_org_role(target_org_id, array['super_admin', 'admin']::public.organization_role[]) then
    raise exception 'Access denied';
  end if;
  if jsonb_typeof(target_items) <> 'array'
    or jsonb_array_length(target_items) < 1
    or jsonb_array_length(target_items) > 50 then
    raise exception 'An invoice must have between 1 and 50 line items';
  end if;
  if target_due_date < target_issue_date then
    raise exception 'The due date must be on or after the issue date';
  end if;

  if target_invoice_id is null then
    insert into public.finance_invoices (
      organization_id, client_id, project_id, invoice_number, issue_date,
      due_date, tax_minor, notes, created_by
    )
    values (
      target_org_id, target_client_id, target_project_id, target_invoice_number,
      target_issue_date, target_due_date, target_tax_minor, target_notes, auth.uid()
    )
    returning id into invoice_id;
  else
    select invoice.status
    into invoice_status
    from public.finance_invoices as invoice
    where invoice.organization_id = target_org_id
      and invoice.id = target_invoice_id
    for update;
    if not found or invoice_status <> 'draft' then
      raise exception 'Only an existing draft invoice can be edited';
    end if;
    update public.finance_invoices
    set client_id = target_client_id,
        project_id = target_project_id,
        invoice_number = target_invoice_number,
        issue_date = target_issue_date,
        due_date = target_due_date,
        tax_minor = target_tax_minor,
        notes = target_notes
    where organization_id = target_org_id and id = target_invoice_id;
    invoice_id := target_invoice_id;
    delete from public.finance_invoice_items
    where organization_id = target_org_id and finance_invoice_items.invoice_id = target_invoice_id;
  end if;

  insert into public.finance_invoice_items (
    organization_id, invoice_id, description, quantity, unit_amount_minor, position
  )
  select
    target_org_id, invoice_id, item.description, item.quantity,
    item.unit_amount_minor, item.position
  from jsonb_to_recordset(target_items) as item(
    description text,
    quantity integer,
    unit_amount_minor bigint,
    position integer
  );
  return invoice_id;
end;
$$;

create function public.has_finance_admin(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(target_org_id, array['super_admin', 'admin']::public.organization_role[]);
$$;

create function public.has_finance_super_admin(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(target_org_id, array['super_admin']::public.organization_role[]);
$$;

create function public.can_view_finance_project(target_org_id uuid, target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_finance_admin(target_org_id)
    or (
      public.has_org_role(target_org_id, array['staff']::public.organization_role[])
      and exists (
        select 1
        from public.finance_project_members as project_member
        where project_member.organization_id = target_org_id
          and project_member.project_id = target_project_id
          and project_member.user_id = auth.uid()
      )
    );
$$;

create function public.validate_finance_project_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.organization_members as member
    where member.organization_id = new.organization_id
      and member.user_id = new.user_id
      and member.status = 'active'
  ) then
    raise exception 'Project assignees must be active members of the same organization';
  end if;
  return new;
end;
$$;

create trigger finance_project_member_validate
before insert or update of organization_id, user_id on public.finance_project_members
for each row execute function public.validate_finance_project_member();

revoke all on function public.has_finance_admin(uuid) from public;
revoke all on function public.has_finance_super_admin(uuid) from public;
revoke all on function public.can_view_finance_project(uuid, uuid) from public;
revoke all on function public.validate_finance_project_member() from public;
grant execute on function public.has_finance_admin(uuid) to authenticated, service_role;
grant execute on function public.has_finance_super_admin(uuid) to authenticated, service_role;
grant execute on function public.can_view_finance_project(uuid, uuid) to authenticated, service_role;

alter table public.finance_categories enable row level security;
alter table public.finance_clients enable row level security;
alter table public.finance_projects enable row level security;
alter table public.finance_project_members enable row level security;
alter table public.finance_invoices enable row level security;
alter table public.finance_invoice_items enable row level security;
alter table public.finance_invoice_emails enable row level security;
alter table public.finance_payroll_entries enable row level security;
alter table public.finance_budgets enable row level security;
alter table public.finance_recurring_rules enable row level security;

drop policy transactions_select_org on public.transactions;
drop policy transactions_insert_org on public.transactions;
drop policy transactions_update_org on public.transactions;
drop policy transactions_delete_org on public.transactions;

create policy transactions_finance_admin_all on public.transactions
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));

create policy finance_categories_admin_all on public.finance_categories
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_clients_admin_all on public.finance_clients
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_projects_select_assigned on public.finance_projects
for select to authenticated
using (public.can_view_finance_project(organization_id, id));
create policy finance_projects_admin_insert on public.finance_projects
for insert to authenticated
with check (public.has_finance_admin(organization_id));
create policy finance_projects_admin_update on public.finance_projects
for update to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_projects_admin_delete on public.finance_projects
for delete to authenticated
using (public.has_finance_admin(organization_id));
create policy finance_project_members_select_assigned on public.finance_project_members
for select to authenticated
using (
  public.has_finance_admin(organization_id)
  or (
    public.has_org_role(organization_id, array['staff']::public.organization_role[])
    and user_id = auth.uid()
  )
);
create policy finance_project_members_admin_manage on public.finance_project_members
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_invoices_admin_all on public.finance_invoices
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_invoice_items_admin_all on public.finance_invoice_items
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_invoice_emails_admin_all on public.finance_invoice_emails
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_payroll_select_owner_or_super_admin on public.finance_payroll_entries
for select to authenticated
using (
  public.has_finance_super_admin(organization_id)
  or (public.is_org_member(organization_id) and user_id = auth.uid())
);
create policy finance_payroll_super_admin_insert on public.finance_payroll_entries
for insert to authenticated
with check (public.has_finance_super_admin(organization_id));
create policy finance_payroll_super_admin_update on public.finance_payroll_entries
for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
create policy finance_payroll_super_admin_delete on public.finance_payroll_entries
for delete to authenticated
using (public.has_finance_super_admin(organization_id));
create policy finance_budgets_admin_all on public.finance_budgets
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));
create policy finance_recurring_admin_all on public.finance_recurring_rules
for all to authenticated
using (public.has_finance_admin(organization_id))
with check (public.has_finance_admin(organization_id));

revoke all on
  public.finance_categories,
  public.finance_clients,
  public.finance_projects,
  public.finance_project_members,
  public.finance_invoices,
  public.finance_invoice_items,
  public.finance_invoice_emails,
  public.finance_payroll_entries,
  public.finance_budgets,
  public.finance_recurring_rules
from anon;
grant select, insert, update, delete on
  public.finance_categories,
  public.finance_clients,
  public.finance_projects,
  public.finance_project_members,
  public.finance_invoices,
  public.finance_invoice_items,
  public.finance_invoice_emails,
  public.finance_payroll_entries,
  public.finance_budgets,
  public.finance_recurring_rules
to authenticated;
grant all on
  public.finance_categories,
  public.finance_clients,
  public.finance_projects,
  public.finance_project_members,
  public.finance_invoices,
  public.finance_invoice_items,
  public.finance_invoice_emails,
  public.finance_payroll_entries,
  public.finance_budgets,
  public.finance_recurring_rules
to service_role;

create function public.mark_finance_invoice_paid(target_invoice_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  invoice_row public.finance_invoices%rowtype;
  transaction_id uuid;
begin
  select *
  into invoice_row
  from public.finance_invoices
  where id = target_invoice_id
  for update;

  if not found or not public.has_finance_admin(invoice_row.organization_id) then
    raise exception 'Invoice not found or access denied';
  end if;
  if invoice_row.status not in ('sent', 'overdue') then
    raise exception 'Only sent or overdue invoices can be marked paid';
  end if;

  insert into public.transactions (
    organization_id, type, client_id, project_id, invoice_id,
    description, customer_name, category, amount_minor,
    currency, status, occurred_on, occurred_at, notes, created_by
  )
  values (
    invoice_row.organization_id, 'income', invoice_row.client_id, invoice_row.project_id,
    invoice_row.id, 'Invoice ' || invoice_row.invoice_number,
    (select client.name from public.finance_clients as client where client.id = invoice_row.client_id),
    'invoice', invoice_row.total_minor,
    'USD', 'completed', current_date, now(), 'Recorded from paid invoice',
    auth.uid()
  )
  returning id into transaction_id;

  update public.finance_invoices
  set status = 'paid', paid_at = now(), paid_transaction_id = transaction_id
  where id = invoice_row.id;
  return transaction_id;
end;
$$;

revoke all on function public.mark_finance_invoice_paid(uuid) from public;
grant execute on function public.mark_finance_invoice_paid(uuid) to authenticated;

create function public.get_finance_overview(
  target_org_id uuid,
  start_on date,
  end_on date
)
returns table (
  income_minor text,
  expense_minor text,
  outstanding_minor text,
  overdue_minor text,
  average_monthly_expense_minor text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)::text,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)::text,
    coalesce((
      select sum(invoice.total_minor)
      from public.finance_invoices as invoice
      where invoice.organization_id = target_org_id
        and invoice.status in ('sent', 'overdue')
    ), 0)::text,
    coalesce((
      select sum(invoice.total_minor)
      from public.finance_invoices as invoice
      where invoice.organization_id = target_org_id
        and (invoice.status = 'overdue' or (invoice.status = 'sent' and invoice.due_date < current_date))
    ), 0)::text,
    floor(
      coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)
      / greatest(1, ((end_on - start_on + 1)::numeric / 30))
    )::bigint::text
  from public.transactions as txn
  where txn.organization_id = target_org_id
    and txn.deleted_at is null
    and txn.status = 'completed'
    and txn.occurred_on between start_on and end_on
    and public.has_finance_admin(target_org_id);
$$;

create function public.get_finance_series(
  target_org_id uuid,
  start_on date,
  end_on date
)
returns table (
  period date,
  income_minor text,
  expense_minor text,
  profit_minor text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    dates.period::date,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)::text,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)::text,
    (
      coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)
      - coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)
    )::text
  from pg_catalog.generate_series(
    pg_catalog.date_trunc('month', start_on::timestamp),
    pg_catalog.date_trunc('month', end_on::timestamp),
    interval '1 month'
  ) as dates(period)
  left join public.transactions as txn
    on txn.organization_id = target_org_id
   and txn.deleted_at is null
   and txn.status = 'completed'
   and txn.occurred_on >= dates.period::date
   and txn.occurred_on < (dates.period + interval '1 month')::date
   and txn.occurred_on >= start_on
   and txn.occurred_on <= end_on
  where public.has_finance_admin(target_org_id)
  group by dates.period
  order by dates.period;
$$;

create function public.get_project_finance(target_org_id uuid)
returns table (
  project_id uuid,
  project_name text,
  income_minor text,
  expense_minor text,
  profit_minor text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    project.id,
    project.name,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)::text,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)::text,
    (
      coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)
      - coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)
    )::text
  from public.finance_projects as project
  left join public.transactions as txn
    on txn.organization_id = project.organization_id
   and txn.project_id = project.id
   and txn.deleted_at is null
   and txn.status = 'completed'
  where project.organization_id = target_org_id
    and public.can_view_finance_project(target_org_id, project.id)
  group by project.id, project.name
  order by project.name;
$$;

create function public.get_finance_revenue_by_client(
  target_org_id uuid,
  start_on date,
  end_on date
)
returns table (client_id uuid, client_name text, income_minor text)
language sql
stable
security invoker
set search_path = ''
as $$
  select client.id, client.name, coalesce(sum(txn.amount_minor), 0)::text
  from public.finance_clients as client
  left join public.transactions as txn
    on txn.organization_id = client.organization_id
   and txn.client_id = client.id
   and txn.type = 'income'
   and txn.status = 'completed'
   and txn.deleted_at is null
   and txn.occurred_on between start_on and end_on
  where client.organization_id = target_org_id
    and public.has_finance_admin(target_org_id)
  group by client.id, client.name
  having coalesce(sum(txn.amount_minor), 0) > 0
  order by coalesce(sum(txn.amount_minor), 0) desc
  limit 10;
$$;

create function public.get_project_finance_range(target_org_id uuid, start_on date, end_on date)
returns table (
  project_id uuid,
  project_name text,
  income_minor text,
  expense_minor text,
  profit_minor text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    project.id,
    project.name,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)::text,
    coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)::text,
    (
      coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)
      - coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)
    )::text
  from public.finance_projects as project
  left join public.transactions as txn
    on txn.organization_id = project.organization_id
   and txn.project_id = project.id
   and txn.deleted_at is null
   and txn.status = 'completed'
   and txn.occurred_on between start_on and end_on
  where project.organization_id = target_org_id
    and public.can_view_finance_project(target_org_id, project.id)
  group by project.id, project.name
  order by project.name;
$$;

create function public.get_finance_budget_actuals(target_org_id uuid)
returns table (
  budget_id uuid,
  name text,
  category_name text,
  period_start date,
  period_end date,
  planned_minor text,
  actual_minor text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    budget.id,
    budget.name,
    category.name,
    budget.period_start,
    budget.period_end,
    budget.planned_minor::text,
    coalesce(sum(txn.amount_minor), 0)::text
  from public.finance_budgets as budget
  left join public.finance_categories as category
    on category.organization_id = budget.organization_id
   and category.id = budget.category_id
  left join public.transactions as txn
    on txn.organization_id = budget.organization_id
   and txn.type = 'expense'
   and txn.status = 'completed'
   and txn.deleted_at is null
   and txn.category_id is not distinct from budget.category_id
   and txn.occurred_on between budget.period_start and budget.period_end
  where budget.organization_id = target_org_id
    and public.has_finance_admin(target_org_id)
  group by budget.id, budget.name, category.name, budget.period_start, budget.period_end
  order by budget.period_start desc, budget.name;
$$;

revoke all on function public.save_finance_draft_invoice(uuid, uuid, uuid, uuid, text, date, date, bigint, text, jsonb) from public;
revoke all on function public.get_finance_overview(uuid, date, date) from public;
revoke all on function public.get_finance_series(uuid, date, date) from public;
revoke all on function public.get_project_finance(uuid) from public;
revoke all on function public.get_finance_revenue_by_client(uuid, date, date) from public;
revoke all on function public.get_project_finance_range(uuid, date, date) from public;
revoke all on function public.get_finance_budget_actuals(uuid) from public;
grant execute on function public.save_finance_draft_invoice(uuid, uuid, uuid, uuid, text, date, date, bigint, text, jsonb) to authenticated;
grant execute on function public.get_finance_overview(uuid, date, date) to authenticated;
grant execute on function public.get_finance_series(uuid, date, date) to authenticated;
grant execute on function public.get_project_finance(uuid) to authenticated;
grant execute on function public.get_finance_revenue_by_client(uuid, date, date) to authenticated;
grant execute on function public.get_project_finance_range(uuid, date, date) to authenticated;
grant execute on function public.get_finance_budget_actuals(uuid) to authenticated;
