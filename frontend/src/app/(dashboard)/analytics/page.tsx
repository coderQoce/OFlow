import { z } from "zod";
import { ArrowDownLeft, ArrowUpRight, FileText, Flame, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { AnalyticsBreakdowns } from "@/features/finance/analytics-charts";
import { CashflowChart } from "@/features/finance/cashflow-chart";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { formatUsdMinor } from "@/lib/money";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function rangeDate(value: string | string[] | undefined, fallback: string) {
  const parsed = dateSchema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, access] = await Promise.all([searchParams, requireFinanceAdmin()]);
  const today = new Date();
  const endDefault = today.toISOString().slice(0, 10);
  const startDefault = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1)).toISOString().slice(0, 10);
  let startOn = rangeDate(params.from, startDefault);
  let endOn = rangeDate(params.to, endDefault);
  if (startOn > endOn) {
    startOn = startDefault;
    endOn = endDefault;
  }
  const [overviewResult, seriesResult, clientsResult, projectsResult] = await Promise.all([
    access.supabase.rpc("get_finance_overview", { target_org_id: access.organization.id, start_on: startOn, end_on: endOn }),
    access.supabase.rpc("get_finance_series", { target_org_id: access.organization.id, start_on: startOn, end_on: endOn }),
    access.supabase.rpc("get_finance_revenue_by_client", { target_org_id: access.organization.id, start_on: startOn, end_on: endOn }),
    access.supabase.rpc("get_project_finance_range", { target_org_id: access.organization.id, start_on: startOn, end_on: endOn }),
  ]);
  for (const [label, error] of [
    ["finance metrics", overviewResult.error],
    ["cash flow series", seriesResult.error],
    ["client revenue", clientsResult.error],
    ["project profit", projectsResult.error],
  ] as const) {
    if (error) throw new Error(`Could not load ${label}: ${error.message}`);
  }
  const overview = overviewResult.data?.[0] ?? {
    income_minor: "0",
    expense_minor: "0",
    outstanding_minor: "0",
    overdue_minor: "0",
    average_monthly_expense_minor: "0",
  };
  const netProfit = BigInt(overview.income_minor) - BigInt(overview.expense_minor);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-indigo-600">Finance</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Analytics</h1><p className="mt-1 text-sm text-slate-500">A database-aggregated view of revenue, spend, and project performance.</p></div>
        <form method="get" className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-3">
          <label className="text-xs font-medium text-slate-500">From<input type="date" name="from" defaultValue={startOn} className="mt-1 block h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-700" /></label>
          <label className="text-xs font-medium text-slate-500">To<input type="date" name="to" defaultValue={endOn} className="mt-1 block h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-700" /></label>
          <button type="submit" className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white">Apply</button>
        </form>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Income" value={formatUsdMinor(overview.income_minor)} description="Completed transactions in range" icon={ArrowDownLeft} tone="emerald" />
        <StatCard label="Expenses" value={formatUsdMinor(overview.expense_minor)} description="Completed transactions in range" icon={ArrowUpRight} tone="amber" />
        <StatCard label="Net profit" value={formatUsdMinor(netProfit)} description="Income less expenses" icon={TrendingUp} tone={netProfit >= 0n ? "indigo" : "amber"} />
        <StatCard label="Outstanding" value={formatUsdMinor(overview.outstanding_minor)} description={`${formatUsdMinor(overview.overdue_minor)} overdue`} icon={FileText} tone="sky" />
        <StatCard label="Burn rate" value={formatUsdMinor(overview.average_monthly_expense_minor)} description="Average monthly expense" icon={Flame} tone="amber" />
      </section>
      <Card className="p-5 sm:p-6">
        <div className="mb-3"><h2 className="text-base font-semibold text-slate-900">Income vs expenses</h2><p className="mt-1 text-sm text-slate-500">Monthly values for {startOn} through {endOn}</p></div>
        <CashflowChart data={(seriesResult.data ?? []).map(({ period, income_minor, expense_minor }) => ({ period, income_minor, expense_minor }))} />
      </Card>
      <AnalyticsBreakdowns
        clients={clientsResult.data ?? []}
        projects={projectsResult.data ?? []}
      />
    </div>
  );
}
