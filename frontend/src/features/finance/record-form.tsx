"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FinanceActionState } from "./actions";

export type RecordFormField = {
  name: string;
  label: string;
  type: "text" | "email" | "number" | "money" | "date" | "select" | "textarea";
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  options?: { value: string; label: string }[];
};

type FormAction = (state: FinanceActionState, formData: FormData) => Promise<FinanceActionState>;

export function RecordForm({
  action,
  fields,
  initial = {},
  submitLabel,
}: {
  action: FormAction;
  fields: RecordFormField[];
  initial?: Record<string, string>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const router = useRouter();

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  return (
    <form action={formAction} className="space-y-4">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      {state.error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p> : null}
      {fields.map((field) => {
        const value = initial[field.name] ?? field.defaultValue ?? "";
        return (
          <label key={field.name} className="block text-sm font-medium text-slate-700">
            {field.label}
            {field.type === "select" ? (
              <select name={field.name} required={field.required} defaultValue={value} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                {!field.required ? <option value="">None</option> : null}
                {(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            ) : field.type === "textarea" ? (
              <textarea name={field.name} required={field.required} defaultValue={value} placeholder={field.placeholder} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
            ) : (
              <Input name={field.name} required={field.required} type={field.type === "money" ? "text" : field.type} inputMode={field.type === "money" ? "decimal" : undefined} defaultValue={value} placeholder={field.placeholder} className="mt-1.5" />
            )}
            {state.fieldErrors?.[field.name]?.[0] ? <span className="mt-1 block text-xs text-rose-600">{state.fieldErrors[field.name][0]}</span> : null}
          </label>
        );
      })}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : submitLabel}</Button>
    </form>
  );
}
