import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { InvoiceActions } from "@/features/finance/invoice-actions";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { formatUsdMinor } from "@/lib/money";
import type { Database } from "@/types/database";

type InvoiceStatus = Database["public"]["Enums"]["finance_invoice_status"];

const statuses: InvoiceStatus[] = ["draft", "sent", "paid", "overdue", "void"];

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, access] = await Promise.all([searchParams, requireFinanceAdmin()]);
  const status = typeof params.status === "string" && statuses.includes(params.status as InvoiceStatus) ? params.status as InvoiceStatus : null;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  let query = access.supabase.from("finance_invoices")
    .select("id, invoice_number, client_id, status, due_date, total_minor, created_at", { count: "exact" })
    .eq("organization_id", access.organization.id)
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  if (search) query = query.ilike("invoice_number", `%${search}%`);
  const { data: invoices, error, count } = await query.range(0, 49);
  if (error) throw new Error(`Could not load invoices: ${error.message}`);

  const clientIds = [...new Set((invoices ?? []).map((invoice) => invoice.client_id))];
  const clientsResult = clientIds.length
    ? await access.supabase.from("finance_clients").select("id, name").eq("organization_id", access.organization.id).in("id", clientIds)
    : { data: [], error: null };
  if (clientsResult.error) throw new Error(`Could not load invoice clients: ${clientsResult.error.message}`);
  const clients = new Map((clientsResult.data ?? []).map((client) => [client.id, client.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Finance</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Invoices</h1>
          <p className="mt-1 text-sm text-slate-500">Prepare client invoices, track payments, and send PDF copies by email.</p>
        </div>
        <Link href="/invoices/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"><Plus size={16} /> New invoice</Link>
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <form method="get" className="flex flex-wrap gap-2">
            <label className="relative">
              <span className="sr-only">Search invoices</span>
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input name="q" defaultValue={search} placeholder="Invoice number" className="h-9 w-48 rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-indigo-500" />
            </label>
            <select name="status" defaultValue={status ?? ""} className="h-9 rounded-lg border border-slate-200 px-3 text-sm text-slate-600">
              <option value="">All statuses</option>
              {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <button type="submit" className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white">Filter</button>
          </form>
          <p className="text-sm text-slate-500">{(count ?? 0).toLocaleString()} invoices</p>
        </div>
        {!invoices?.length ? <EmptyState title="No invoices yet" description="Create an invoice draft to begin tracking client billing." /> : (
          <div className="divide-y divide-slate-100">
            {invoices.map((invoice) => (
              <div key={invoice.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <Link href={`/invoices/${invoice.id}`} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{invoice.invoice_number}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{invoice.status}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{clients.get(invoice.client_id) ?? "Client"} · Due {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${invoice.due_date}T00:00:00Z`))}</p>
                </Link>
                <p className="text-lg font-semibold tabular-nums text-slate-900">{formatUsdMinor(invoice.total_minor)}</p>
                <InvoiceActions id={invoice.id} status={invoice.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
