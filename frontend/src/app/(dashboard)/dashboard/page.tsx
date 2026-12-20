import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Activity,
  BriefcaseBusiness,
  FileText,
  Users,
} from "lucide-react";
import { CashflowChart } from "@/features/finance/cashflow-chart";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatUsdMinor } from "@/lib/money";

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
  let projects: { id: string; name: string; status: string; linked_repo_names: string[] }[] = [];

  if (canViewFinance) {
    const [overviewResult, seriesResult] = await Promise.all([
      supabase.rpc("get_finance_overview", { target_org_id: organization.id, start_on: startOn, end_on: endOn }),
      supabase.rpc("get_finance_series", { target_org_id: organization.id, start_on: startOn, end_on: endOn }),
    ]);
    if (overviewResult.error) throw new Error(`Could not load finance overview: ${overviewResult.error.message}`);
    if (seriesResult.error) throw new Error(`Could not load cash flow: ${seriesResult.error.message}`);
    finance = overviewResult.data?.[0] ?? null;
    cashflow = (seriesResult.data ?? []).map(({ period, income_minor, expense_minor }) => ({ period, income_minor, expense_minor }));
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

  const activity = activityResult.data ?? [];
  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Good to see you</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Business overview</h1>
          <p className="mt-1 text-sm text-slate-500">{organization.name} · {dateLabel}</p>
        </div>
        {canViewFinance ? (
          <div className="flex flex-wrap gap-2">
            <Link href="/income/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700">
              <ArrowDownLeft size={16} aria-hidden="true" /> Record income
            </Link>
            <Link href="/expenses/new" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <ArrowUpRight size={16} aria-hidden="true" /> Add expense
            </Link>
          </div>
        ) : null}
      </div>

      {canViewFinance && finance ? (
        <>
          <section aria-label="Finance statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Income" value={formatUsdMinor(finance.income_minor)} description="Completed transactions · last 6 months" icon={ArrowDownLeft} tone="emerald" />
            <StatCard label="Expenses" value={formatUsdMinor(finance.expense_minor)} description="Completed transactions · last 6 months" icon={ArrowUpRight} tone="amber" />
            <StatCard label="Outstanding invoices" value={formatUsdMinor(finance.outstanding_minor)} description={`${formatUsdMinor(finance.overdue_minor)} overdue`} icon={FileText} tone="sky" />
            <StatCard label="Active members" value={(memberCountResult.count ?? 0).toLocaleString()} description="People in this workspace" icon={Users} tone="indigo" />
          </section>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
            <Card className="p-5 sm:p-6">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900">Cash flow</h2>
                <p className="mt-1 text-sm text-slate-500">Income compared with expenses over the last six months</p>
              </div>
              <CashflowChart data={cashflow} />
            </Card>
            <Card className="p-5 sm:p-6">
              <p className="text-sm font-medium text-slate-500">Average monthly spend</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{formatUsdMinor(finance.average_monthly_expense_minor)}</p>
              <p className="mt-1 text-sm text-slate-500">Based on the selected six-month window</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <Link href="/invoices" className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/50">
                  <FileText size={18} className="text-indigo-600" aria-hidden="true" />
                  <span className="mt-3 block text-sm font-semibold text-slate-800">Invoices</span>
                  <span className="mt-1 block text-xs text-slate-500">Create and send</span>
                </Link>
                <Link href="/projects" className="rounded-xl border border-slate-200 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/50">
                  <BriefcaseBusiness size={18} className="text-indigo-600" aria-hidden="true" />
                  <span className="mt-3 block text-sm font-semibold text-slate-800">Projects</span>
                  <span className="mt-1 block text-xs text-slate-500">Track profitability</span>
                </Link>
              </div>
            </Card>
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
