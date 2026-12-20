-- Run in Supabase SQL Editor as an administrator after applying setup.sql and migrations.
-- Uses an existing organization, exercises the shared audit trigger on the affected
-- entity tables, and rolls back all fixture data at the end.
begin;
do $$
declare
  org_id uuid;
  client_id uuid;
  project_id uuid;
  category_id uuid;
  spare_category_id uuid;
  budget_id uuid;
  transaction_id uuid;
  stamp text := replace(gen_random_uuid()::text, '-', '');
begin
  select id into strict org_id from public.organizations order by created_at limit 1;

  insert into public.finance_clients (organization_id, name)
    values (org_id, 'audit-smoke-client-' || stamp) returning id into client_id;
  update public.finance_clients set notes = 'updated by audit smoke test' where id = client_id;\n  update public.finance_clients set archived_at = now() where id = client_id;

  insert into public.finance_projects (organization_id, client_id, name)
    values (org_id, client_id, 'audit-smoke-project-' || stamp) returning id into project_id;
  update public.finance_projects set description = 'updated by audit smoke test' where id = project_id;\n  update public.finance_projects set archived_at = now() where id = project_id;

  insert into public.finance_categories (organization_id, name, type)
    values (org_id, 'audit-smoke-category-' || stamp, 'expense') returning id into category_id;
  update public.finance_categories set color = '#123456' where id = category_id;
  insert into public.finance_categories (organization_id, name, type)
    values (org_id, 'audit-smoke-delete-category-' || stamp, 'expense') returning id into spare_category_id;

  insert into public.finance_budgets (organization_id, category_id, name, period_start, period_end, planned_minor)
    values (org_id, category_id, 'audit-smoke-budget-' || stamp, current_date, current_date + 30, 10000)
    returning id into budget_id;
  update public.finance_budgets set planned_minor = 12000 where id = budget_id;

  insert into public.transactions (organization_id, type, description, amount_minor, occurred_on, category_id, status)
    values (org_id, 'expense', 'audit-smoke-transaction-' || stamp, 1000, current_date, category_id, 'pending')
    returning id into transaction_id;
  update public.transactions set deleted_at = now(), deleted_by = auth.uid(), deletion_reason = 'audit smoke test'
    where id = transaction_id;

  delete from public.finance_budgets where id = budget_id;
  delete from public.finance_projects where id = project_id;
  delete from public.finance_clients where id = client_id;
  delete from public.finance_categories where id = spare_category_id;
end;
$$;
rollback;

