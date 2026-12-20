"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";

export default function AnalyticsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Analytics failed to load:", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <ErrorState title="Analytics are temporarily unavailable" description="Try again, or adjust the date range after your connection is restored." />
      <div className="pb-8 text-center"><Button onClick={reset}>Try again</Button></div>
    </div>
  );
}
