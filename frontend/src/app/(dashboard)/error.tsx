"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard segment failed to load.", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-96 max-w-xl flex-col items-center justify-center px-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-700">!</span>
      <h1 className="mt-4 text-xl font-semibold text-slate-950">We couldn’t load this workspace page</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">The request failed. Please try again; if it continues, check your connection and Supabase project status.</p>
      <Button className="mt-5" onClick={reset}>Try again</Button>
    </main>
  );
}
