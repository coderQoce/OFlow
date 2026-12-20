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
    <form action={action} className="space-y-6">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="type" value={type} />
      {state.error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p> : null}
      <label className="block text-sm font-semibold text-slate-700">
        Description
        <Input required name="description" minLength={1} maxLength={240} autoFocus={!initial} placeholder={type === "income" ? "e.g. Website project payment" : "e.g. Software subscription"} defaultValue={initial?.description} className="mt-1.5 font-normal" />
      </label>
      {state.fieldErrors?.description?.[0] ? <p className="text-xs text-rose-600">{state.fieldErrors.description[0]}</p> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Amount (USD)
          <Input required name="amount" inputMode="decimal" maxLength={24} placeholder="0.00" aria-describedby="transaction-amount-help" defaultValue={initial ? formatUsdMinor(initial.amount_minor).replace("$", "").replaceAll(",", "") : ""} className="mt-1.5 font-normal tabular-nums" />
          <span id="transaction-amount-help" className="mt-1 block text-xs font-normal text-slate-500">Enter a positive amount with up to 2 decimal places.</span>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Date
          <Input required type="date" name="occurredOn" defaultValue={initial?.occurred_on ?? today} className="mt-1.5 font-normal" />
        </label>
      </div>
      {state.fieldErrors?.amount?.[0] ? <p role="alert" className="-mt-4 text-xs text-rose-600">{state.fieldErrors.amount[0]}</p> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Category
          <select name="categoryId" defaultValue={initial?.category_id ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-normal text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10">
            <option value="">Uncategorized</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Status
          <select name="status" defaultValue={initial?.status ?? "completed"} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-normal text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10">
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </label>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Client
          <select name="clientId" defaultValue={initial?.client_id ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-normal text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10">
            <option value="">No client</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Project
          <select name="projectId" defaultValue={initial?.project_id ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-normal text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10">
            <option value="">No project</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold text-slate-700">
        Notes
        <textarea name="notes" maxLength={1000} defaultValue={initial?.notes ?? ""} rows={3} placeholder="Optional details for your records" className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10" />
      </label>
      {initial?.status === "completed" ? (
        <label className="block text-sm font-semibold text-slate-700">
          Reason for editing this completed transaction
          <Input required name="changeReason" minLength={1} maxLength={500} placeholder="Explain what changed" defaultValue="" className="mt-1.5 font-normal" />
        </label>
      ) : <input type="hidden" name="changeReason" value="" />}
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : initial ? "Save changes" : `Add ${type}`}</Button>
        <button type="button" onClick={() => router.back()} className="text-sm font-medium text-slate-600 hover:text-slate-900">Cancel</button>
      </div>
    </form>
  );
}
