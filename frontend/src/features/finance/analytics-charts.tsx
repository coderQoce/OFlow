"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatUsdMinor } from "@/lib/money";

type ClientPoint = { client_name: string; income_minor: string };
type ProjectPoint = { project_name: string; income_minor: string; expense_minor: string; profit_minor: string };

function ClientTooltip({ active, payload }: { active?: boolean; payload?: { payload: ClientPoint }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-lg"><p className="font-medium text-slate-900">{point.client_name}</p><p className="mt-1 text-emerald-700">{formatUsdMinor(point.income_minor)}</p></div>;
}

function ProjectTooltip({ active, payload }: { active?: boolean; payload?: { payload: ProjectPoint }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-lg"><p className="mb-1 font-medium text-slate-900">{point.project_name}</p><p className="text-emerald-700">Income {formatUsdMinor(point.income_minor)}</p><p className="text-rose-700">Expenses {formatUsdMinor(point.expense_minor)}</p><p className="mt-1 font-medium text-slate-800">Profit {formatUsdMinor(point.profit_minor)}</p></div>;
}

export function AnalyticsBreakdowns({ clients, projects }: { clients: ClientPoint[]; projects: ProjectPoint[] }) {
  const clientsForChart = clients.map((point) => ({ ...point, amount_plot: Number(BigInt(point.income_minor)) }));
  const projectsForChart = projects.map((point) => ({ ...point, profit_plot: Number(BigInt(point.profit_minor)) }));
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Revenue by client</h2>
        <p className="mt-1 text-xs text-slate-500">Completed income during the selected range</p>
        {!clients.length ? <p className="flex h-64 items-center justify-center text-sm text-slate-500">No client revenue in this period.</p> : (
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clientsForChart} layout="vertical" margin={{ left: 10, right: 12 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="client_name" width={100} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ClientTooltip />} />
                <Bar dataKey="amount_plot" fill="#4f46e5" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Project profit</h2>
        <p className="mt-1 text-xs text-slate-500">Completed project income minus expenses</p>
        {!projects.length ? <p className="flex h-64 items-center justify-center text-sm text-slate-500">No project financial activity in this period.</p> : (
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectsForChart} margin={{ left: 0, right: 12 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="project_name" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip content={<ProjectTooltip />} />
                <Legend />
                <Bar dataKey="profit_plot" name="Profit" radius={[5, 5, 0, 0]}>
                  {projectsForChart.map((project) => <Cell key={project.project_name} fill={BigInt(project.profit_minor) >= 0n ? "#059669" : "#e11d48"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
