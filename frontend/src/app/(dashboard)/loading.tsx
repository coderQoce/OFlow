import { Card } from "@/components/ui/card";

export default function DashboardSegmentLoading() {
  return (
    <main aria-busy="true" className="space-y-6">
      <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <Card key={item} className="h-32 animate-pulse bg-slate-100" />)}
      </div>
      <Card className="h-96 animate-pulse bg-slate-100" />
      <span className="sr-only">Loading workspace data</span>
    </main>
  );
}
