import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { saveRecurringRuleAction } from "@/features/finance/actions";
import { RecordForm } from "@/features/finance/record-form";
import { RecurringRuleToggle } from "@/features/finance/recurring-actions";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { formatUsdMinor } from "@/lib/money";

export default async function RecurringPage() {
  const { organization, supabase } = await requireFinanceAdmin();
  const canEdit = organization.role === "super_admin";
  const [rulesResult, categoriesResult, clientsResult, projectsResult] = await Promise.all([
    supabase.from("finance_recurring_rules").select("id, type, category_id, client_id, project_id, description, amount_minor, cadence, next_run_on, end_on, is_active")
      .eq("organization_id", organization.id).order("next_run_on"),
    supabase.from("finance_categories").select("id, name, type").eq("organization_id", organization.id).order("name"),
    supabase.from("finance_clients").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name"),
    supabase.from("finance_projects").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name"),
  ]);
  if (rulesResult.error) throw new Error(`Could not load recurring rules: ${rulesResult.error.message}`);
  if (categoriesResult.error) throw new Error(`Could not load recurring categories: ${categoriesResult.error.message}`);
  if (clientsResult.error) throw new Error(`Could not load recurring clients: ${clientsResult.error.message}`);
  if (projectsResult.error) throw new Error(`Could not load recurring projects: ${projectsResult.error.message}`);
  const fields = [
    { name: "type", label: "Type", type: "select" as const, required: true, options: ["income", "expense"].map((item) => ({ value: item, label: item })) },
    { name: "description", label: "Description", type: "text" as const, required: true },
    { name: "amount", label: "Amount (USD)", type: "money" as const, required: true },
    { name: "categoryId", label: "Category", type: "select" as const, options: (categoriesResult.data ?? []).map((item) => ({ value: item.id, label: `${item.name} (${item.type})` })) },
    { name: "clientId", label: "Client", type: "select" as const, options: (clientsResult.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
    { name: "projectId", label: "Project", type: "select" as const, options: (projectsResult.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
    { name: "cadence", label: "Frequency", type: "select" as const, required: true, options: ["weekly", "monthly", "quarterly", "yearly"].map((item) => ({ value: item, label: item })) },
    { name: "nextRunOn", label: "Next run", type: "date" as const, required: true },
    { name: "endOn", label: "End date", type: "date" as const },
  ];
  return (
    <div className="space-y-6">
      <header><p className="text-sm font-medium text-indigo-600">Finance</p><h1 className="mt-1 text-2xl font-semibold text-slate-950">Recurring rules</h1><p className="mt-1 text-sm text-slate-500">Scheduled transactions are created by the protected daily cron job.</p></header>
      <Card className="p-5"><h2 className="mb-4 text-sm font-semibold text-slate-900">Create recurring rule</h2><RecordForm action={saveRecurringRuleAction} fields={fields} submitLabel="Create rule" /></Card>
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Scheduled entries</h2></div>
        {!rulesResult.data?.length ? <EmptyState title="No recurring rules" description="Create a rule for a regular income or expense." /> : (
          <div className="divide-y divide-slate-100">
            {rulesResult.data.map((rule) => {
              const initial = {
                id: rule.id,
                type: rule.type,
                description: rule.description,
                amount: formatUsdMinor(rule.amount_minor).replace("$", "").replaceAll(",", ""),
                categoryId: rule.category_id ?? "",
                clientId: rule.client_id ?? "",
                projectId: rule.project_id ?? "",
                cadence: rule.cadence,
                nextRunOn: rule.next_run_on,
                endOn: rule.end_on ?? "",
              };
              return <div key={rule.id} className="grid gap-3 p-5 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                <div><p className="font-medium text-slate-900">{rule.description}</p><p className="mt-1 text-sm capitalize text-slate-500">{rule.type} · {rule.cadence} · Next {rule.next_run_on}</p><p className="mt-1 text-sm font-semibold text-slate-700">{formatUsdMinor(rule.amount_minor)}</p></div>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs ${rule.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{rule.is_active ? "Active" : "Paused"}</span>
                {canEdit ? <div className="flex min-w-0 flex-wrap items-center gap-4"><RecurringRuleToggle id={rule.id} active={rule.is_active} /><details className="min-w-0 flex-1"><summary className="cursor-pointer text-sm font-medium text-indigo-700">Edit</summary><div className="mt-3 w-full max-w-sm"><RecordForm action={saveRecurringRuleAction} initial={initial} fields={fields} submitLabel="Save changes" /></div></details></div> : null}
              </div>;
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
