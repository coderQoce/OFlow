import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyticsLoading() {
  return (
    <div className="space-y-7" aria-label="Loading analytics">
      <div className="flex justify-between"><Skeleton className="h-12 w-64" /><Skeleton className="h-10 w-64" /></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32" />)}</div>
      <div className="grid gap-5 xl:grid-cols-2">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-80" />)}</div>
    </div>
  );
}
