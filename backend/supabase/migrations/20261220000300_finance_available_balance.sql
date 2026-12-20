-- Adds an all-time balance after completed expenses and outstanding commitments.
create or replace function public.get_finance_available_balance(target_org_id uuid)
returns table (
  income_minor text,
  expense_minor text,
  budget_remaining_minor text,
  planned_payroll_minor text,
  balance_minor text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with transaction_totals as (
    select
      coalesce(sum(txn.amount_minor) filter (where txn.type = 'income'), 0)::bigint as income_minor,
      coalesce(sum(txn.amount_minor) filter (where txn.type = 'expense'), 0)::bigint as expense_minor
    from public.transactions as txn
    where txn.organization_id = target_org_id
      and txn.status = 'completed'
      and txn.deleted_at is null
  ), budget_commitments as (
    select coalesce(sum(greatest(budget.planned_minor - coalesce(actuals.amount_minor, 0), 0)), 0)::bigint as remaining_minor
    from public.finance_budgets as budget
    left join lateral (
      select sum(txn.amount_minor)::bigint as amount_minor
      from public.transactions as txn
      where txn.organization_id = budget.organization_id
        and txn.type = 'expense'
        and txn.status = 'completed'
        and txn.deleted_at is null
        and txn.occurred_on between budget.period_start and budget.period_end
        and (budget.category_id is null or txn.category_id = budget.category_id)
    ) as actuals on true
    where budget.organization_id = target_org_id
      and budget.period_end >= current_date
  ), payroll_commitments as (
    select coalesce(sum(payroll.amount_minor), 0)::bigint as planned_minor
    from public.finance_payroll_entries as payroll
    where payroll.organization_id = target_org_id
      and payroll.status = 'planned'
  )
  select
    totals.income_minor::text,
    totals.expense_minor::text,
    budgets.remaining_minor::text,
    payroll.planned_minor::text,
    (totals.income_minor - totals.expense_minor - budgets.remaining_minor - payroll.planned_minor)::text
  from transaction_totals as totals
  cross join budget_commitments as budgets
  cross join payroll_commitments as payroll
  where public.has_finance_admin(target_org_id);
$$;

revoke all on function public.get_finance_available_balance(uuid) from public;
grant execute on function public.get_finance_available_balance(uuid) to authenticated;
