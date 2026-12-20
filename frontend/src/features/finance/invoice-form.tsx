"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveInvoiceAction, type FinanceActionState } from "./actions";
import { formatUsdMinor } from "@/lib/money";

type Line = { description: string; quantity: string; unitAmount: string };
type InvoiceInitial = {
  id: string;
  invoice_number: string;
  client_id: string;
  project_id: string | null;
  issue_date: string;
  due_date: string;
  tax_minor: number;
  notes: string;
  items: { description: string; quantity: number; unit_amount_minor: number }[];
};

function minorInput(value: number) {
  return formatUsdMinor(value).replace("$", "").replaceAll(",", "");
}

export function InvoiceForm({
  clients,
  projects,
  today,
  dueDateDefault,
  initial,
}: {
  clients: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  today: string;
  dueDateDefault: string;
  initial?: InvoiceInitial;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(saveInvoiceAction, {});
  const [lines, setLines] = useState<Line[]>(initial?.items.map((item) => ({
    description: item.description,
    quantity: String(item.quantity),
    unitAmount: minorInput(item.unit_amount_minor),
  })) ?? [{ description: "", quantity: "1", unitAmount: "" }]);
  const router = useRouter();
  const serializedLines = JSON.stringify(lines.map((line) => ({
    description: line.description,
    quantity: line.quantity,
    unitAmount: line.unitAmount,
  })));

  useEffect(() => {
    if (state.success) router.push("/invoices");
  }, [router, state.success]);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
  }

  return (
    <form action={action} className="space-y-6">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="itemsJson" value={serializedLines} />
      {state.error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Client
          <select required name="clientId" defaultValue={initial?.client_id ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">Select a client</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Project
          <select name="projectId" defaultValue={initial?.project_id ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
            <option value="">No project</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Invoice number
          <Input required name="invoiceNumber" maxLength={40} defaultValue={initial?.invoice_number ?? ""} placeholder="INV-2025-001" className="mt-1.5" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Tax (USD)
          <Input required name="tax" inputMode="decimal" defaultValue={initial ? minorInput(initial.tax_minor) : "0.00"} className="mt-1.5" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Issue date
          <Input required type="date" name="issueDate" defaultValue={initial?.issue_date ?? today} className="mt-1.5" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Due date
          <Input required type="date" name="dueDate" defaultValue={initial?.due_date ?? dueDateDefault} className="mt-1.5" />
        </label>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Line items</h2>
            <p className="mt-1 text-xs text-slate-500">Each amount is stored as exact USD cents.</p>
          </div>
          <Button type="button" variant="secondary" onClick={() => setLines((current) => [...current, { description: "", quantity: "1", unitAmount: "" }])}>
            <Plus size={15} /> Add line
          </Button>
        </div>
        <div className="space-y-3">
          {lines.map((line, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_100px_140px_40px]">
              <Input aria-label={`Line ${index + 1} description`} required maxLength={240} placeholder="Description" value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} />
              <Input aria-label={`Line ${index + 1} quantity`} required type="number" min={1} max={100000} step={1} value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} />
              <Input aria-label={`Line ${index + 1} unit amount`} required inputMode="decimal" placeholder="0.00" value={line.unitAmount} onChange={(event) => updateLine(index, { unitAmount: event.target.value })} />
              <button type="button" disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))} aria-label={`Remove line ${index + 1}`} className="flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"><Trash2 size={17} /></button>
            </div>
          ))}
        </div>
        {state.fieldErrors?.itemsJson?.[0] ? <p className="mt-2 text-xs text-rose-600">{state.fieldErrors.itemsJson[0]}</p> : null}
      </section>

      <label className="block text-sm font-medium text-slate-700">
        Notes
        <textarea name="notes" rows={3} maxLength={2000} defaultValue={initial?.notes ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
      </label>
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save draft"}</Button>
        <Button type="button" variant="secondary" onClick={() => router.push("/invoices")}>Cancel</Button>
      </div>
    </form>
  );
}
