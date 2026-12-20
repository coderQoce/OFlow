import { Skeleton } from "@/components/ui/skeleton";

export default function ActivityLoading() {
  return (
    <div className="space-y-6" aria-label="Loading activity">
      <div className="flex justify-between"><Skeleton className="h-12 w-64" /><Skeleton className="h-10 w-64" /></div>
      <Skeleton className="h-125" />
    </div>
  );
}
