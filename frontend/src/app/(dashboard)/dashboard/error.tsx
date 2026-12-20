"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard failed to load:", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <ErrorState title="We couldn’t load your overview" description="Please try again. If the problem continues, contact your workspace administrator." />
      <div className="pb-8 text-center">
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
