"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";

export default function UsersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("User management failed to load:", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <ErrorState title="We couldn’t load the members" description="Please try again. Your changes are not affected by this error." />
      <div className="pb-8 text-center"><Button onClick={reset}>Try again</Button></div>
    </div>
  );
}
