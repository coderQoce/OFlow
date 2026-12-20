"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatUsdMinor } from "@/lib/money";
import { saveTransactionAction, type FinanceActionState } from "./actions";

type TransactionFormProps = {
  type: "income" | "expense";
  categories: { id: string; name: string }[];
  clients: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  today: string;
  initial?: {
    id: string;
    description: string;
    amount_minor: number;
    category_id: string | null;
    client_id: string | null;
    project_id: string | null;
    occurred_on: string;
    status: "pending" | "completed" | "failed";
    notes: string;
    change_reason: string | null;
  };
};

const initialState: FinanceActionState = {};

export function TransactionForm({ type, categories, clients, projects, today, initial }: TransactionFormProps) {
  const [state, action, pending] = useActionState(saveTransactionAction, initialState);
  const router = useRouter();

  useEffect(() => {
    if (state.success) router.push(type === "income" ? "/income" : "/expenses");
  }, [router, state.success, type]);

  return (
    <form action={action} className="space-y-5">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="type" value={type} />
      {state.error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p> : null}
      <label className="block text-sm font-medium text-slate-700">
        Description
        <Input required name="description" maxLength={240} defaultValue={initial?.description} className="mt-1.5" />
      </label>
      {state.fieldErrors?.description?.[0] ? <p className="text-xs text-rose-600">{state.fieldErrors.description[0]}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Amount (USD)
          <Input required name="amount" inputMode="decimal" placeholder="0.00" defaultValue={initial ? formatUsdMinor(initial.amount_minor).replace("$", "").replaceAll(",", "") : ""} className="mt-1.5" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Date
          <Input required type="date" name="occurredOn" defaultValue={initial?.occurred_on ?? today} className="mt-1.5" />
        </label>
      </div>
      {state.fieldErrors?.amount?.[0] ? <p className="text-xs text-rose-600">{state.fieldErrors.amount[0]}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Category
          <select name="categoryId" defaultValue={initial?.category_id ?? ""} className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">Uncategorized</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Status
          <select name="status" defaultValue={initial?.status ?? "completed"} className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Client
          <select name="clientId" defaultValue={initial?.client_id ?? ""} className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">No client</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Project
          <select name="projectId" defaultValue={initial?.project_id ?? ""} className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">No project</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Notes
        <textarea name="notes" maxLength={1000} defaultValue={initial?.notes ?? ""} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
      </label>
      {initial?.status === "completed" ? (
        <label className="block text-sm font-medium text-slate-700">
          Reason for editing this completed transaction
          <Input required name="changeReason" maxLength={500} defaultValue="" className="mt-1.5" />
        </label>
      ) : <input type="hidden" name="changeReason" value="" />}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : initial ? "Save changes" : `Add ${type}`}</Button>
        <button type="button" onClick={() => router.back()} className="text-sm font-medium text-slate-600 hover:text-slate-900">Cancel</button>
      </div>
    </form>
  );
}
