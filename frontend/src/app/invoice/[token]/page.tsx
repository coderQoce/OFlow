import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { formatUsdMinor } from "@/lib/money";

export const metadata = { title: "Invoice | OFlow", robots: { index: false, follow: false } };

export default function PublicInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8"><div className="mx-auto h-96 max-w-3xl animate-pulse rounded-2xl bg-white" /></main>}>
      <PublicInvoiceContent params={params} />
    </Suspense>
  );
}

async function PublicInvoiceContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,100}$/.test(token)) notFound();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const admin = createAdminSupabaseClient();
  const { data: invoice, error } = await admin.from("finance_invoices")
    .select("id, organization_id, client_id, invoice_number, status, issue_date, due_date, subtotal_minor, tax_minor, total_minor, notes, public_token_expires_at")
    .eq("public_token_hash", tokenHash)
    .maybeSingle();
  if (error) throw new Error(`Could not load public invoice: ${error.message}`);
  if (!invoice || !invoice.public_token_expires_at || invoice.public_token_expires_at <= new Date().toISOString()) notFound();
  const [{ data: client, error: clientError }, { data: items, error: itemsError }] = await Promise.all([
    admin.from("finance_clients").select("name, address").eq("organization_id", invoice.organization_id).eq("id", invoice.client_id).maybeSingle(),
    admin.from("finance_invoice_items").select("id, description, quantity, unit_amount_minor, line_total_minor").eq("organization_id", invoice.organization_id).eq("invoice_id", invoice.id).order("position"),
  ]);
  if (clientError) throw new Error(`Could not load public invoice client: ${clientError.message}`);
  if (itemsError) throw new Error(`Could not load public invoice items: ${itemsError.message}`);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <article className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="flex items-start justify-between border-b border-slate-100 p-6 sm:p-9">
          <div><p className="text-sm font-bold tracking-[0.18em] text-indigo-600">OFLOW</p><h1 className="mt-8 text-3xl font-semibold text-slate-950">Invoice</h1><p className="mt-2 text-sm text-slate-500">{invoice.invoice_number}</p></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs capitalize text-slate-600">{invoice.status}</span>
        </header>
        <div className="space-y-8 p-6 sm:p-9">
          <section className="grid gap-4 sm:grid-cols-2">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bill to</p><p className="mt-2 font-medium text-slate-900">{client?.name}</p><p className="mt-1 whitespace-pre-line text-sm text-slate-500">{client?.address}</p></div>
            <div className="space-y-1 text-sm sm:text-right"><p><span className="text-slate-500">Issued </span>{invoice.issue_date}</p><p><span className="text-slate-500">Due </span>{invoice.due_date}</p></div>
          </section>
          <div className="overflow-x-auto">
            <table className="w-full min-w-140 text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><tr><th className="py-3">Description</th><th className="py-3 text-right">Qty</th><th className="py-3 text-right">Rate</th><th className="py-3 text-right">Amount</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{(items ?? []).map((item) => <tr key={item.id}><td className="py-4 text-slate-800">{item.description}</td><td className="py-4 text-right text-slate-600">{item.quantity}</td><td className="py-4 text-right text-slate-600">{formatUsdMinor(item.unit_amount_minor)}</td><td className="py-4 text-right font-medium text-slate-900">{formatUsdMinor(item.line_total_minor)}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="ml-auto max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatUsdMinor(invoice.subtotal_minor)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Tax</span><span>{formatUsdMinor(invoice.tax_minor)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-950"><span>Total</span><span>{formatUsdMinor(invoice.total_minor)}</span></div>
          </div>
          {invoice.notes ? <p className="whitespace-pre-wrap border-t border-slate-100 pt-5 text-sm text-slate-600">{invoice.notes}</p> : null}
        </div>
      </article>
    </main>
  );
}
