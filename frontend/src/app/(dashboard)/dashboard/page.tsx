import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Activity,
  BriefcaseBusiness,
  FileText,
  Users,
  CalendarDays,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { CashflowChart } from "@/features/finance/cashflow-chart";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatUsdMinor } from "@/lib/money";
import type { Database } from "@/types/database";

type FinanceSeriesRow = Database["public"]["Functions"]["get_finance_series"]["Returns"][number];
type FinanceBalanceRow = Database["public"]["Functions"]["get_finance_available_balance"]["Returns"][number];
type ActivitySummaryRow = Pick<Database["public"]["Tables"]["activity_logs"]["Row"], "id" | "action" | "entity_type" | "created_at">;

function formatAction(action: string) {
  return action.replaceAll("_", " ");
}

export default async function DashboardOverviewPage() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) return null;

  const supabase = await createServerSupabaseClient();
  const canViewFinance = organization.role === "super_admin" || organization.role === "admin";
  const [activityResult, memberCountResult] = await Promise.all([
    supabase
      .from("activity_logs")
      .select("id, action, entity_type, created_at")
      .eq("organization_id", organization.id)
      .order("created_at", { ascending: false })
      .limit(6),
    canViewFinance
      ? supabase.from("organization_members").select("id", { count: "exact", head: true }).eq("organization_id", organization.id).eq("status", "active")
      : Promise.resolve({ count: null, error: null }),
  ]);
  if (activityResult.error) throw new Error(`Could not load recent activity: ${activityResult.error.message}`);
  if (memberCountResult.error) throw new Error(`Could not load workspace member count: ${memberCountResult.error.message}`);

  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const startOn = start.toISOString().slice(0, 10);
  const endOn = now.toISOString().slice(0, 10);
  const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(now);

  let finance: {
    income_minor: string;
    expense_minor: string;
    outstanding_minor: string;
    overdue_minor: string;
    average_monthly_expense_minor: string;
  } | null = null;
  let cashflow: { period: string; income_minor: string; expense_minor: string }[] = [];
  let balance: FinanceBalanceRow | null = null;
  let projects: { id: string; name: string; status: string; linked_repo_names: string[] }[] = [];

  if (canViewFinance) {
    const [overviewResult, seriesResult, balanceResult] = await Promise.all([
      supabase.rpc("get_finance_overview", { target_org_id: organization.id, start_on: startOn, end_on: endOn }),
      supabase.rpc("get_finance_series", { target_org_id: organization.id, start_on: startOn, end_on: endOn }),
      supabase.rpc("get_finance_available_balance", { target_org_id: organization.id }),
    ]);
    if (overviewResult.error) throw new Error(`Could not load finance overview: ${overviewResult.error.message}`);
    if (seriesResult.error) throw new Error(`Could not load cash flow: ${seriesResult.error.message}`);
    if (balanceResult.error) throw new Error(`Could not load overall balance: ${balanceResult.error.message}`);
    finance = overviewResult.data?.[0] ?? null;
    balance = balanceResult.data?.[0] ?? null;
    cashflow = (seriesResult.data ?? []).map((item: FinanceSeriesRow) => ({
      period: item.period,
      income_minor: item.income_minor,
      expense_minor: item.expense_minor,
    }));
  } else if (organization.role === "staff") {
    const { data, error } = await supabase
      .from("finance_projects")
      .select("id, name, status, linked_repo_names")
      .eq("organization_id", organization.id)
      .is("archived_at", null)
      .order("updated_at", { ascending: false })
      .limit(6);
    if (error) throw new Error(`Could not load assigned projects: ${error.message}`);
    projects = data ?? [];
  }

  const activity: ActivitySummaryRow[] = activityResult.data ?? [];
  const displayName = typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name.trim().split(" ")[0] : "there";
  return (
    <div className="space-y-6 pb-6 sm:space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-blue-100 bg-linear-to-br from-white via-white to-blue-50/70 p-5 shadow-sm sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 size-80 rounded-full bg-blue-200/25 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-3 py-1.5 text-xs font-medium text-blue-800 shadow-sm"><Sparkles size={14} aria-hidden="true" /> Workspace overview</div>
            <h1 className="mt-4 min-w-0 wrap-break-word text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Hi, {displayName}</h1>
            <p className="mt-2 text-sm text-slate-500">Here’s what’s happening at <span className="font-medium text-slate-700">{organization.name}</span>.</p>
          </div>
          <div className="flex flex-col gap-2 min-[420px]:flex-row lg:items-center">
            <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-3.5 text-sm font-medium text-slate-600"><CalendarDays size={16} className="text-slate-400" aria-hidden="true" />{dateLabel}</span>
            {canViewFinance ? <>
              <Link href="/income/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-blue-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/25"><Plus size={17} aria-hidden="true" /> Add income</Link>
              <Link href="/expenses/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/15"><Plus size={17} aria-hidden="true" /> Add expense</Link>
            </> : null}
          </div>
        </div>
      </section>

      {canViewFinance && finance ? (
        <>
          <section aria-label="Finance statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Income", value: formatUsdMinor(finance.income_minor), note: "Received in the last 6 months", icon: ArrowDownLeft, tone: "blue" },
              { label: "Expenses", value: formatUsdMinor(finance.expense_minor), note: "Spent in the last 6 months", icon: ArrowUpRight, tone: "amber" },
              { label: "Outstanding invoices", value: formatUsdMinor(finance.outstanding_minor), note: `${formatUsdMinor(finance.overdue_minor)} overdue`, icon: FileText, tone: "sky" },
              { label: "Active members", value: (memberCountResult.count ?? 0).toLocaleString(), note: "In this workspace", icon: Users, tone: "indigo" },
            ].map(({ label, value, note, icon: Icon, tone }) => <Card key={label} className="group rounded-2xl border-slate-100 bg-white/85 p-4 shadow-[0_8px_30px_-20px_rgba(15,23,42,0.18)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md sm:p-5">
              <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-slate-500">{label}</p><span className={`flex size-9 items-center justify-center rounded-xl ${tone === "blue" ? "bg-blue-50 text-blue-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : tone === "sky" ? "bg-sky-50 text-sky-700" : "bg-slate-100 text-slate-700"}`}><Icon size={17} aria-hidden="true" /></span></div>
              <p className="mt-4 wrap-break-word text-xl font-semibold tracking-tight tabular-nums text-slate-950 sm:text-2xl">{value}</p><p className="mt-1 text-xs text-slate-500">{note}</p>
            </Card>)}
          </section>
          {balance ? <Card className="balance-card-enter relative isolate overflow-hidden border border-blue-200/70 bg-linear-to-br from-white/55 via-blue-50/30 to-white/20 text-slate-900 shadow-lg shadow-blue-950/5 backdrop-blur-2xl">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-blue-300/20 blur-3xl" />
            <div className="p-5 sm:p-7 lg:p-8"><div className="grid gap-7 lg:grid-cols-[minmax(240px,0.85fr)_minmax(0,1.7fr)] lg:items-center">
              <div className="min-w-0"><div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/75 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm"><span aria-hidden="true" className={`size-2 rounded-full ${BigInt(balance.balance_minor) < 0n ? "bg-rose-500" : "bg-blue-500"}`} /> Current position</div><p className={`mt-4 wrap-break-word text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl ${BigInt(balance.balance_minor) < 0n ? "text-rose-600" : "text-slate-950"}`}>{formatUsdMinor(balance.balance_minor)}</p><p className="mt-2 text-sm text-slate-500">Available after current commitments</p></div>
              <dl className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
                <div className="rounded-xl border border-white/80 bg-white/25 p-3.5 shadow-sm backdrop-blur-md sm:p-4"><dt className="text-xs font-medium text-slate-500">Income received</dt><dd className="mt-2 wrap-break-word text-base font-semibold tabular-nums text-blue-700 sm:text-lg">{formatUsdMinor(balance.income_minor)}</dd></div>
                <div className="rounded-xl border border-white/80 bg-white/25 p-3.5 shadow-sm backdrop-blur-md sm:p-4"><dt className="text-xs font-medium text-slate-500">Completed expenses</dt><dd className="mt-2 wrap-break-word text-base font-semibold tabular-nums text-slate-800 sm:text-lg">−{formatUsdMinor(balance.expense_minor)}</dd></div>
                <div className="rounded-xl border border-white/80 bg-white/25 p-3.5 shadow-sm backdrop-blur-md sm:p-4"><dt className="text-xs font-medium text-slate-500">Budget remaining</dt><dd className="mt-2 wrap-break-word text-base font-semibold tabular-nums text-slate-800 sm:text-lg">−{formatUsdMinor(balance.budget_remaining_minor)}</dd></div>
                <div className="rounded-xl border border-white/80 bg-white/25 p-3.5 shadow-sm backdrop-blur-md sm:p-4"><dt className="text-xs font-medium text-slate-500">Planned payroll</dt><dd className="mt-2 wrap-break-word text-base font-semibold tabular-nums text-slate-800 sm:text-lg">−{formatUsdMinor(balance.planned_payroll_minor)}</dd></div>
              </dl>
            </div></div>
          </Card> : null}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.75fr)]">
            <Card className="min-w-0 overflow-hidden rounded-2xl border-slate-100 bg-white/90 p-4 shadow-sm sm:p-6"><div className="mb-2 flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-base font-semibold text-slate-900">Cash flow</h2><p className="mt-1 text-sm text-slate-500">Income and expenses · last six months</p></div><Link href="/analytics" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-800 hover:text-blue-950">Explore <ChevronRight size={15} /></Link></div><CashflowChart data={cashflow} /></Card>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
              <Card className="relative overflow-hidden rounded-2xl border-blue-100 bg-linear-to-br from-blue-50/80 to-white p-5 shadow-sm sm:p-6"><div aria-hidden="true" className="absolute -right-8 -top-8 size-28 rounded-full bg-blue-200/25 blur-2xl" /><div className="relative"><p className="text-sm font-medium text-slate-500">Average monthly spend</p><p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{formatUsdMinor(finance.average_monthly_expense_minor)}</p><p className="mt-1 text-xs text-slate-500">Across the last six months</p></div></Card>
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2"><Link href="/invoices" className="group min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><span className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-800"><FileText size={17} /></span><span className="mt-3 flex items-center justify-between gap-1 text-sm font-semibold text-slate-800">Invoices<ChevronRight size={15} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700" /></span><span className="mt-1 block text-xs text-slate-500">Billing overview</span></Link><Link href="/projects" className="group min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><span className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-800"><BriefcaseBusiness size={17} /></span><span className="mt-3 flex items-center justify-between gap-1 text-sm font-semibold text-slate-800">Projects<ChevronRight size={15} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700" /></span><span className="mt-1 block text-xs text-slate-500">Work in progress</span></Link></div>
            </div>
          </div>
        </>
      ) : organization.role === "staff" ? (
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Your assigned projects</h2>
              <p className="mt-1 text-sm text-slate-500">Projects shared with your account</p>
            </div>
            <BriefcaseBusiness className="text-indigo-600" size={20} aria-hidden="true" />
          </div>
          {projects.length === 0 ? <EmptyState title="No projects assigned" description="Projects assigned to you will appear here." /> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => (
                <Link key={project.id} href={`/projects/${project.id}`} className="rounded-xl border border-slate-200 p-4 hover:border-indigo-200 hover:bg-indigo-50/30">
                  <p className="font-medium text-slate-900">{project.name}</p>
                  <p className="mt-1 text-xs capitalize text-slate-500">{project.status.replaceAll("_", " ")}</p>
                  <p className="mt-3 text-xs text-slate-400">{project.linked_repo_names.length} linked repositories</p>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Your workspace</h2>
          <p className="mt-1 text-sm text-slate-500">Workspace finance and management tools are available to authorized administrators.</p>
          <Link href="/activity" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-indigo-700 hover:text-indigo-900"><Activity size={16} /> View recent activity</Link>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
            <p className="mt-1 text-xs text-slate-500">The latest changes in your workspace</p>
          </div>
          <Link href="/activity" className="text-xs font-semibold text-indigo-700 hover:text-indigo-900">View all</Link>
        </div>
        {activity.length === 0 ? (
          <EmptyState title="No activity yet" description="Workspace activity will appear here as your team begins working." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {activity.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Activity size={16} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium capitalize text-slate-800">{formatAction(item.action)}</p>
                    <p className="mt-0.5 text-xs capitalize text-slate-500">{item.entity_type.replaceAll("_", " ")}</p>
                  </div>
                </div>
                <time dateTime={item.created_at} className="shrink-0 text-xs text-slate-400">
                  {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(item.created_at))}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
