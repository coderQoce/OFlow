import type { LucideIcon } from "lucide-react";
import { Card } from "./card";

type StatCardProps = {
  label: string;
  value: string;
  description: string;
  icon: LucideIcon;
  tone?: "indigo" | "emerald" | "amber" | "sky";
};

const tones = {
  indigo: "bg-indigo-50 text-indigo-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
};

export function StatCard({ label, value, description, icon: Icon, tone = "indigo" }: StatCardProps) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon aria-hidden="true" size={19} />
        </span>
      </div>
    </Card>
  );
}
