-- Restrict row updates across workspace and finance records to super admins.
-- Admins retain normal reads, inserts, and deletes. Record updates are super-admin only.
drop policy if exists business_records_super_admin_updates on public.business_records;
create policy business_records_super_admin_updates
on public.business_records as restrictive for update to authenticated
using (public.has_org_role(organization_id, array['super_admin']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['super_admin']::public.organization_role[]));
drop policy if exists organization_members_super_admin_updates on public.organization_members;
create policy organization_members_super_admin_updates
on public.organization_members as restrictive for update to authenticated
using (public.has_org_role(organization_id, array['super_admin']::public.organization_role[]))
with check (public.has_org_role(organization_id, array['super_admin']::public.organization_role[]));
drop policy if exists profiles_self_or_super_admin_updates on public.profiles;
create policy profiles_self_or_super_admin_updates
on public.profiles as restrictive for update to authenticated
using (
  exists (
    select 1 from public.organization_members as target
    where target.user_id = profiles.user_id
      and public.has_org_role(target.organization_id, array['super_admin']::public.organization_role[])
  )
)
with check (
  exists (
    select 1 from public.organization_members as target
    where target.user_id = profiles.user_id
      and public.has_org_role(target.organization_id, array['super_admin']::public.organization_role[])
  )
);
drop policy if exists transactions_super_admin_updates on public.transactions;
create policy transactions_super_admin_updates
on public.transactions as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_categories_super_admin_updates on public.finance_categories;
create policy finance_categories_super_admin_updates
on public.finance_categories as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_clients_super_admin_updates on public.finance_clients;
create policy finance_clients_super_admin_updates
on public.finance_clients as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_projects_super_admin_updates on public.finance_projects;
create policy finance_projects_super_admin_updates
on public.finance_projects as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_project_members_super_admin_updates on public.finance_project_members;
create policy finance_project_members_super_admin_updates
on public.finance_project_members as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_invoices_super_admin_updates on public.finance_invoices;
create policy finance_invoices_super_admin_updates
on public.finance_invoices as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_invoice_items_super_admin_updates on public.finance_invoice_items;
create policy finance_invoice_items_super_admin_updates
on public.finance_invoice_items as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_invoice_emails_super_admin_updates on public.finance_invoice_emails;
create policy finance_invoice_emails_super_admin_updates
on public.finance_invoice_emails as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_payroll_entries_super_admin_updates on public.finance_payroll_entries;
create policy finance_payroll_entries_super_admin_updates
on public.finance_payroll_entries as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_budgets_super_admin_updates on public.finance_budgets;
create policy finance_budgets_super_admin_updates
on public.finance_budgets as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));
drop policy if exists finance_recurring_rules_super_admin_updates on public.finance_recurring_rules;
create policy finance_recurring_rules_super_admin_updates
on public.finance_recurring_rules as restrictive for update to authenticated
using (public.has_finance_super_admin(organization_id))
with check (public.has_finance_super_admin(organization_id));

