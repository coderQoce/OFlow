import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { InvoiceForm } from "./invoice-form";
import { InvoiceActions } from "./invoice-actions";
import { requireFinanceAdmin } from "./permissions";
import { formatUsdMinor } from "@/lib/money";

export async function InvoiceEditorPage({ invoiceId }: { invoiceId?: string }) {
  const { organization, supabase } = await requireFinanceAdmin();
  if (invoiceId && organization.role !== "super_admin") redirect("/invoices");
  const todayDate = new Date();
  const today = todayDate.toISOString().slice(0, 10);
  todayDate.setUTCDate(todayDate.getUTCDate() + 30);
  const dueDateDefault = todayDate.toISOString().slice(0, 10);
  const [clientsResult, projectsResult, invoiceResult, itemsResult] = await Promise.all([
    supabase.from("finance_clients").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name"),
    supabase.from("finance_projects").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name"),
    invoiceId
      ? supabase.from("finance_invoices").select("id, invoice_number, client_id, project_id, issue_date, due_date, tax_minor, notes, status").eq("organization_id", organization.id).eq("id", invoiceId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    invoiceId
      ? supabase.from("finance_invoice_items").select("description, quantity, unit_amount_minor").eq("organization_id", organization.id).eq("invoice_id", invoiceId).order("position")
      : Promise.resolve({ data: [], error: null }),
  ]);
  for (const [label, error] of [
    ["clients", clientsResult.error],
    ["projects", projectsResult.error],
    ["invoice", invoiceResult.error],
    ["invoice items", itemsResult.error],
  ] as const) {
    if (error) throw new Error(`Could not load ${label}: ${error.message}`);
  }
  if (invoiceId && (!invoiceResult.data || invoiceResult.data.status !== "draft")) notFound();

  const initial = invoiceResult.data ? {
    ...invoiceResult.data,
    items: itemsResult.data ?? [],
  } : undefined;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href="/invoices" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← Invoices</Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">{initial ? `Edit ${initial.invoice_number}` : "Create invoice"}</h1>
        <p className="mt-1 text-sm text-slate-500">Build an itemized USD invoice. You can email it after saving the draft.</p>
      </div>
      <Card className="p-5 sm:p-7">
        <InvoiceForm clients={clientsResult.data ?? []} projects={projectsResult.data ?? []} today={today} dueDateDefault={dueDateDefault} initial={initial ?? undefined} />
      </Card>
    </div>
  );
}

export async function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const { organization, supabase } = await requireFinanceAdmin();
  const canEdit = organization.role === "super_admin";
  const { data: invoice, error } = await supabase.from("finance_invoices")
    .select("id, invoice_number, client_id, project_id, status, issue_date, due_date, subtotal_minor, tax_minor, total_minor, notes, paid_at")
    .eq("organization_id", organization.id).eq("id", invoiceId).maybeSingle();
  if (error) throw new Error(`Could not load invoice: ${error.message}`);
  if (!invoice) notFound();
  const [{ data: client, error: clientError }, { data: items, error: itemsError }, { data: emails, error: emailsError }] = await Promise.all([
    supabase.from("finance_clients").select("name, billing_email, address").eq("organization_id", organization.id).eq("id", invoice.client_id).maybeSingle(),
    supabase.from("finance_invoice_items").select("id, description, quantity, unit_amount_minor, line_total_minor").eq("organization_id", organization.id).eq("invoice_id", invoice.id).order("position"),
    supabase.from("finance_invoice_emails").select("id, recipient, status, sent_at, type, error_message, created_at").eq("organization_id", organization.id).eq("invoice_id", invoice.id).order("created_at", { ascending: false }),
  ]);
  if (clientError) throw new Error(`Could not load invoice client: ${clientError.message}`);
  if (itemsError) throw new Error(`Could not load invoice lines: ${itemsError.message}`);
  if (emailsError) throw new Error(`Could not load invoice email history: ${emailsError.message}`);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link href="/invoices" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← Invoices</Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{invoice.invoice_number}</h1>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{invoice.status}</span>
          </div>
          <p className="mt-1 text-sm text-slate-500">For {client?.name ?? "Client"} · Due {invoice.due_date}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && invoice.status === "draft" ? <Link href={`/invoices/${invoice.id}/edit`} className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Edit draft</Link> : null}
          <Link href={`/invoices/${invoice.id}/print`} target="_blank" className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Print / PDF</Link>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-4 border-b border-slate-100 bg-slate-50/70 p-5 sm:grid-cols-3">
          <div><p className="text-xs font-medium text-slate-500">Bill to</p><p className="mt-1 font-medium text-slate-900">{client?.name}</p><p className="text-sm text-slate-500">{client?.billing_email}</p></div>
          <div><p className="text-xs font-medium text-slate-500">Issued</p><p className="mt-1 font-medium text-slate-900">{invoice.issue_date}</p></div>
          <div><p className="text-xs font-medium text-slate-500">Due</p><p className="mt-1 font-medium text-slate-900">{invoice.due_date}</p></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Description</th><th className="px-5 py-3 text-right">Qty</th><th className="px-5 py-3 text-right">Rate</th><th className="px-5 py-3 text-right">Amount</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {(items ?? []).map((item) => <tr key={item.id}><td className="px-5 py-3.5 text-slate-800">{item.description}</td><td className="px-5 py-3.5 text-right text-slate-600">{item.quantity}</td><td className="px-5 py-3.5 text-right text-slate-600">{formatUsdMinor(item.unit_amount_minor)}</td><td className="px-5 py-3.5 text-right font-medium text-slate-900">{formatUsdMinor(item.line_total_minor)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="ml-auto max-w-sm space-y-2 border-t border-slate-100 p-5">
          <div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>{formatUsdMinor(invoice.subtotal_minor)}</span></div>
          <div className="flex justify-between text-sm text-slate-600"><span>Tax</span><span>{formatUsdMinor(invoice.tax_minor)}</span></div>
          <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-950"><span>Total</span><span>{formatUsdMinor(invoice.total_minor)}</span></div>
        </div>
      </Card>
      {invoice.notes ? <Card className="p-5"><h2 className="text-sm font-semibold text-slate-900">Notes</h2><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{invoice.notes}</p></Card> : null}
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Invoice actions</h2>
        <InvoiceActions id={invoice.id} status={invoice.status} canEdit={canEdit} />
      </Card>
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Email history</h2>
        {!emails?.length ? <p className="mt-2 text-sm text-slate-500">No invoice emails have been sent.</p> : (
          <ul className="mt-3 divide-y divide-slate-100">
            {emails.map((email) => <li key={email.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span className="text-slate-700">{email.type === "initial" ? "Invoice" : "Reminder"} · {email.recipient}</span>
              <span className={email.status === "sent" ? "text-emerald-700" : "text-rose-700"}>{email.status}{email.error_message ? ` — ${email.error_message}` : ""}</span>
            </li>)}
          </ul>
        )}
      </Card>
    </div>
  );
}
