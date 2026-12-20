"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";

export default function SettingsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Settings page failed to load:", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <ErrorState title="Settings could not be loaded" description="Please try again in a moment." />
      <div className="pb-8 text-center"><Button onClick={reset}>Try again</Button></div>
    </div>
  );
}
