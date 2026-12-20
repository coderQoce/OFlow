"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { setRecurringRuleActiveAction, type FinanceActionState } from "./actions";

export function RecurringRuleToggle({ id, active }: { id: string; active: boolean }) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(setRecurringRuleActiveAction, {});
  const router = useRouter();
  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="isActive" value={String(!active)} />
      <button type="submit" disabled={pending} className="text-sm font-medium text-indigo-700 hover:text-indigo-900 disabled:opacity-50">{active ? "Pause" : "Resume"}</button>
      {state.error ? <span role="alert" className="sr-only">{state.error}</span> : null}
    </form>
  );
}
