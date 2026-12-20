import { notFound } from "next/navigation";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { PrintButton } from "@/features/finance/print-button";
import { formatUsdMinor } from "@/lib/money";

export default async function PrintInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { organization, supabase } = await requireFinanceAdmin();
  const { data: invoice, error } = await supabase.from("finance_invoices")
    .select("id, invoice_number, client_id, status, issue_date, due_date, subtotal_minor, tax_minor, total_minor, notes")
    .eq("organization_id", organization.id).eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load printable invoice: ${error.message}`);
  if (!invoice) notFound();
  const [{ data: client, error: clientError }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from("finance_clients").select("name, billing_email, address").eq("organization_id", organization.id).eq("id", invoice.client_id).maybeSingle(),
    supabase.from("finance_invoice_items").select("id, description, quantity, unit_amount_minor, line_total_minor").eq("organization_id", organization.id).eq("invoice_id", id).order("position"),
  ]);
  if (clientError) throw new Error(`Could not load invoice client: ${clientError.message}`);
  if (itemsError) throw new Error(`Could not load invoice lines: ${itemsError.message}`);
  return (
    <article className="mx-auto max-w-4xl space-y-8 bg-white p-6 text-slate-900 sm:p-10 print:max-w-none print:p-0">
      <header className="flex items-start justify-between border-b border-slate-200 pb-8">
        <div>
          <p className="text-sm font-bold tracking-[0.18em] text-indigo-600">OFLOW</p>
          <h1 className="mt-8 text-4xl font-semibold">Invoice</h1>
          <p className="mt-2 text-slate-500">{invoice.invoice_number}</p>
        </div>
        <PrintButton />
      </header>
      <section className="grid gap-6 sm:grid-cols-2">
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bill to</p><p className="mt-2 font-semibold">{client?.name}</p><p className="mt-1 whitespace-pre-line text-sm text-slate-600">{client?.address}</p><p className="mt-1 text-sm text-slate-600">{client?.billing_email}</p></div>
        <div className="space-y-2 sm:text-right"><p><span className="text-slate-500">Status: </span><span className="capitalize">{invoice.status}</span></p><p><span className="text-slate-500">Issued: </span>{invoice.issue_date}</p><p><span className="text-slate-500">Due: </span>{invoice.due_date}</p></div>
      </section>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><tr><th className="py-3">Description</th><th className="py-3 text-right">Qty</th><th className="py-3 text-right">Rate</th><th className="py-3 text-right">Amount</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{(items ?? []).map((item) => <tr key={item.id}><td className="py-4">{item.description}</td><td className="py-4 text-right">{item.quantity}</td><td className="py-4 text-right">{formatUsdMinor(item.unit_amount_minor)}</td><td className="py-4 text-right">{formatUsdMinor(item.line_total_minor)}</td></tr>)}</tbody>
      </table>
      <div className="ml-auto max-w-sm space-y-3">
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatUsdMinor(invoice.subtotal_minor)}</span></div>
        <div className="flex justify-between text-sm"><span>Tax</span><span>{formatUsdMinor(invoice.tax_minor)}</span></div>
        <div className="flex justify-between border-t border-slate-300 pt-3 text-lg font-semibold"><span>Total due</span><span>{formatUsdMinor(invoice.total_minor)}</span></div>
      </div>
      {invoice.notes ? <section className="border-t border-slate-200 pt-5"><h2 className="text-sm font-semibold">Notes</h2><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{invoice.notes}</p></section> : null}
    </article>
  );
}
