import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { saveBudgetAction } from "@/features/finance/actions";
import { RecordForm } from "@/features/finance/record-form";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { formatUsdMinor } from "@/lib/money";

export default async function BudgetsPage() {
  const { organization, supabase } = await requireFinanceAdmin();
  const [categoriesResult, budgetsResult] = await Promise.all([
    supabase.from("finance_categories").select("id, name").eq("organization_id", organization.id).eq("type", "expense").order("name"),
    supabase.rpc("get_finance_budget_actuals", { target_org_id: organization.id }),
  ]);
  if (categoriesResult.error) throw new Error(`Could not load budget categories: ${categoriesResult.error.message}`);
  if (budgetsResult.error) throw new Error(`Could not load planned and actual spending: ${budgetsResult.error.message}`);
  const fields = [
    { name: "name", label: "Budget name", type: "text" as const, required: true },
    { name: "categoryId", label: "Category", type: "select" as const, options: (categoriesResult.data ?? []).map((category) => ({ value: category.id, label: category.name })) },
    { name: "periodStart", label: "Period starts", type: "date" as const, required: true },
    { name: "periodEnd", label: "Period ends", type: "date" as const, required: true },
    { name: "planned", label: "Planned amount (USD)", type: "money" as const, required: true, placeholder: "0.00" },
    { name: "notes", label: "Notes", type: "textarea" as const },
  ];

  return (
    <div className="space-y-6">
      <header><p className="text-sm font-medium text-indigo-600">Finance</p><h1 className="mt-1 text-2xl font-semibold text-slate-950">Budgets</h1><p className="mt-1 text-sm text-slate-500">Compare planned spending with completed expenses, calculated in the database.</p></header>
      <Card className="p-5"><h2 className="mb-4 text-sm font-semibold text-slate-900">Create a budget</h2><RecordForm action={saveBudgetAction} fields={fields} submitLabel="Add budget" /></Card>
      {!budgetsResult.data?.length ? <Card><EmptyState title="No budgets yet" description="Create a budget to compare planned and actual spending." /></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgetsResult.data.map((budget) => {
            const planned = BigInt(budget.planned_minor);
            const actual = BigInt(budget.actual_minor);
            const percentage = planned > 0n ? Number((actual * 10000n) / planned) / 100 : 0;
            const bounded = Math.min(100, Math.max(0, percentage));
            const initial = {
              id: budget.budget_id,
              name: budget.name,
              categoryId: categoriesResult.data?.find((category) => category.name === budget.category_name)?.id ?? "",
              periodStart: budget.period_start,
              periodEnd: budget.period_end,
              planned: formatUsdMinor(budget.planned_minor).replace("$", "").replaceAll(",", ""),
            };
            return <Card key={budget.budget_id} className="p-5">
              <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{budget.name}</h2><p className="mt-1 text-xs text-slate-500">{budget.category_name ?? "All expense categories"} · {budget.period_start} – {budget.period_end}</p></div><span className="text-xs font-medium text-slate-500">{percentage.toFixed(1)}%</span></div>
              <div className="mt-5 grid grid-cols-2 gap-3"><div><p className="text-xs text-slate-500">Actual</p><p className="mt-1 font-semibold text-slate-900">{formatUsdMinor(budget.actual_minor)}</p></div><div className="text-right"><p className="text-xs text-slate-500">Planned</p><p className="mt-1 font-semibold text-slate-900">{formatUsdMinor(budget.planned_minor)}</p></div></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${percentage > 100 ? "bg-rose-500" : "bg-indigo-500"}`} style={{ width: `${bounded}%` }} /></div>
              <details className="mt-4"><summary className="cursor-pointer text-sm font-medium text-indigo-700">Edit budget</summary><div className="mt-4"><RecordForm action={saveBudgetAction} initial={initial} fields={fields} submitLabel="Save budget" /></div></details>
            </Card>;
          })}
        </div>
      )}
    </div>
  );
}
