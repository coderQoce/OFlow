begin;

select set_config('oflow.test.super_admin', '<SUPER_ADMIN_AUTH_UUID>', true);
select set_config('oflow.test.admin', '<ADMIN_AUTH_UUID>', true);
select set_config('oflow.test.staff', '<STAFF_AUTH_UUID>', true);
select set_config('oflow.test.user', '<USER_AUTH_UUID>', true);
select set_config('oflow.test.other_org_admin', '<OTHER_ORG_ADMIN_AUTH_UUID>', true);

do $$
declare
  super_admin_id uuid := current_setting('oflow.test.super_admin')::uuid;
  admin_id uuid := current_setting('oflow.test.admin')::uuid;
  staff_id uuid := current_setting('oflow.test.staff')::uuid;
  user_id uuid := current_setting('oflow.test.user')::uuid;
  other_org_admin_id uuid := current_setting('oflow.test.other_org_admin')::uuid;
  org_a uuid;
  org_b uuid;
  client_id uuid;
  assigned_project_id uuid;
  unassigned_project_id uuid;
  invoice_id uuid;
begin
  if exists (
    select 1
    from unnest(array[super_admin_id, admin_id, staff_id, user_id, other_org_admin_id]) as test_user(id)
    where not exists (select 1 from auth.users where auth.users.id = test_user.id)
  ) then
    raise exception 'Replace all five auth UUID placeholders with existing auth.users IDs';
  end if;

  insert into public.organizations (name, slug, created_by)
  values ('Finance RLS A', 'finance-rls-a-' || substr(super_admin_id::text, 1, 8), super_admin_id)
  returning id into org_a;
  insert into public.organizations (name, slug, created_by)
  values ('Finance RLS B', 'finance-rls-b-' || substr(other_org_admin_id::text, 1, 8), other_org_admin_id)
  returning id into org_b;

  insert into public.organization_members (organization_id, user_id, role, status)
  values
    (org_a, super_admin_id, 'super_admin', 'active'),
    (org_a, admin_id, 'admin', 'active'),
    (org_a, staff_id, 'staff', 'active'),
    (org_a, user_id, 'user', 'active'),
    (org_b, other_org_admin_id, 'super_admin', 'active');

  insert into public.finance_clients (organization_id, name, billing_email, created_by)
  values (org_a, 'Finance RLS Client', 'billing@example.test', super_admin_id)
  returning id into client_id;
  insert into public.finance_projects (organization_id, client_id, name, created_by)
  values (org_a, client_id, 'Assigned Finance Project', super_admin_id)
  returning id into assigned_project_id;
  insert into public.finance_projects (organization_id, client_id, name, created_by)
  values (org_a, client_id, 'Unassigned Finance Project', super_admin_id)
  returning id into unassigned_project_id;
  insert into public.finance_project_members (organization_id, project_id, user_id, created_by)
  values (org_a, assigned_project_id, staff_id, super_admin_id);

  insert into public.transactions (organization_id, client_id, project_id, description, amount_minor, type, status, occurred_on, created_by)
  values (org_a, client_id, assigned_project_id, 'Finance RLS transaction', 12500, 'income', 'completed', current_date, super_admin_id);

  insert into public.finance_invoices (organization_id, client_id, invoice_number, due_date, created_by)
  values (org_a, client_id, 'RLS-INV-A', current_date + 14, super_admin_id)
  returning id into invoice_id;
  insert into public.finance_invoice_emails (organization_id, invoice_id, recipient, subject, status, type, created_by)
  values (org_a, invoice_id, 'billing@example.test', 'Finance RLS invoice', 'sent', 'initial', super_admin_id);
  insert into public.finance_payroll_entries (organization_id, user_id, amount_minor, period_start, period_end, created_by)
  values (org_a, user_id, 50000, current_date - 14, current_date, super_admin_id);

  perform set_config('oflow.test.org_a', org_a::text, true);
  perform set_config('oflow.test.org_b', org_b::text, true);
  perform set_config('oflow.test.client', client_id::text, true);
  perform set_config('oflow.test.assigned_project', assigned_project_id::text, true);
  perform set_config('oflow.test.unassigned_project', unassigned_project_id::text, true);
  perform set_config('oflow.test.invoice', invoice_id::text, true);
end;
$$;

set local role authenticated;

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', current_setting('oflow.test.super_admin'), 'role', 'authenticated', 'aud', 'authenticated')::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.super_admin'), true);
select set_config('request.jwt.claim.role', 'authenticated', true);
do $$
declare
  changed_rows integer;
begin
  update public.finance_clients
  set notes = 'super admin edit check'
  where id = current_setting('oflow.test.client')::uuid;
  get diagnostics changed_rows = row_count;
  if changed_rows <> 1 then
    raise exception 'Super admin could not update a finance record';
  end if;
  if not exists (select 1 from public.transactions where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'Super admin could not read finance transactions in their org';
  end if;
  if not exists (select 1 from public.finance_invoice_emails where invoice_id = current_setting('oflow.test.invoice')::uuid) then
    raise exception 'Super admin could not read invoice email history';
  end if;
  if not exists (select 1 from public.finance_payroll_entries where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'Super admin could not read payroll';
  end if;
  if exists (select 1 from public.transactions where organization_id = current_setting('oflow.test.org_b')::uuid) then
    raise exception 'Super admin in org A can read org B transactions';
  end if;
end;
$$;

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', current_setting('oflow.test.admin'), 'role', 'authenticated', 'aud', 'authenticated')::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.admin'), true);
do $$
declare
  changed_rows integer;
begin
  update public.finance_clients
  set notes = 'admin edit should be blocked'
  where id = current_setting('oflow.test.client')::uuid;
  get diagnostics changed_rows = row_count;
  if changed_rows <> 0 then
    raise exception 'Admin was able to edit a finance record';
  end if;
  if not exists (select 1 from public.finance_clients where id = current_setting('oflow.test.client')::uuid) then
    raise exception 'Admin could not read organization finance clients';
  end if;
  if exists (select 1 from public.finance_payroll_entries where user_id = current_setting('oflow.test.user')::uuid) then
    raise exception 'Admin can read payroll belonging to another user';
  end if;
end;
$$;

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', current_setting('oflow.test.staff'), 'role', 'authenticated', 'aud', 'authenticated')::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.staff'), true);
do $$
begin
  if not exists (select 1 from public.finance_projects where id = current_setting('oflow.test.assigned_project')::uuid) then
    raise exception 'Staff cannot read an assigned project';
  end if;
  if exists (select 1 from public.finance_projects where id = current_setting('oflow.test.unassigned_project')::uuid) then
    raise exception 'Staff can read an unassigned project';
  end if;
  if exists (select 1 from public.finance_clients where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'Staff can read finance client records';
  end if;
  if exists (select 1 from public.transactions where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'Staff can read finance transactions';
  end if;
  if exists (select 1 from public.finance_invoice_emails where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'Staff can read invoice email history';
  end if;
end;
$$;

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', current_setting('oflow.test.user'), 'role', 'authenticated', 'aud', 'authenticated')::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.user'), true);
do $$
begin
  if not exists (select 1 from public.finance_payroll_entries where user_id = auth.uid()) then
    raise exception 'A user cannot read their own payroll record';
  end if;
  if exists (select 1 from public.finance_clients where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'A regular user can read finance client records';
  end if;
  if exists (select 1 from public.transactions where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'A regular user can read finance transactions';
  end if;
end;
$$;

select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', current_setting('oflow.test.other_org_admin'), 'role', 'authenticated', 'aud', 'authenticated')::text,
  true
);
select set_config('request.jwt.claim.sub', current_setting('oflow.test.other_org_admin'), true);
do $$
declare
  cross_org_insert_denied boolean := false;
begin
  if exists (select 1 from public.finance_clients where organization_id = current_setting('oflow.test.org_a')::uuid) then
    raise exception 'Other-organization super admin can read org A finance data';
  end if;
  begin
    insert into public.finance_clients (organization_id, name)
    values (current_setting('oflow.test.org_a')::uuid, 'Forbidden cross-org client');
  exception when insufficient_privilege then
    cross_org_insert_denied := true;
  end;
  if not cross_org_insert_denied then
    raise exception 'Cross-organization finance insert was not denied';
  end if;
end;
$$;

rollback;
