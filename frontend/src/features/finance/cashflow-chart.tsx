"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatUsdMinor } from "@/lib/money";

type Point = {
  period: string;
  income_minor: string;
  expense_minor: string;
  income_plot: number;
  expense_plot: number;
};

function ExactTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-lg">
      <p className="mb-2 font-medium text-slate-800">{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${point.period}T00:00:00Z`))}</p>
      <p className="text-emerald-700">Income: {formatUsdMinor(point.income_minor)}</p>
      <p className="text-rose-700">Expenses: {formatUsdMinor(point.expense_minor)}</p>
    </div>
  );
}

export function CashflowChart({ data }: { data: { period: string; income_minor: string; expense_minor: string }[] }) {
  const chartData = useMemo(() => data.map((point) => ({
    ...point,
    income_plot: Number(BigInt(point.income_minor)),
    expense_plot: Number(BigInt(point.expense_minor)),
  })), [data]);

  if (data.length === 0) return <div className="flex h-72 items-center justify-center text-sm text-slate-500">No cash flow data for this period.</div>;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="period" tickFormatter={(value: string) => new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`))} axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} />
          <YAxis hide />
          <Tooltip content={<ExactTooltip />} />
          <Legend verticalAlign="top" height={32} />
          <Line name="Income" dataKey="income_plot" type="monotone" stroke="#059669" strokeWidth={2.5} dot={{ r: 3, fill: "#059669" }} activeDot={{ r: 5 }} />
          <Line name="Expenses" dataKey="expense_plot" type="monotone" stroke="#e11d48" strokeWidth={2.5} dot={{ r: 3, fill: "#e11d48" }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
