import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TransactionForm } from "./transaction-form";
import { TransactionTable } from "./transaction-table";
import { listTransactions } from "./transactions-query";
import { requireFinanceAdmin } from "./permissions";

type Props = {
  type: "income" | "expense";
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function TransactionsPage({ type, searchParams }: Props) {
  const [params, access] = await Promise.all([searchParams, requireFinanceAdmin()]);
  const [result, categoriesResult, clientsResult, projectsResult] = await Promise.all([
    listTransactions(type, params),
    access.supabase.from("finance_categories").select("id, name").eq("organization_id", access.organization.id).eq("type", type).order("name"),
    access.supabase.from("finance_clients").select("id, name").eq("organization_id", access.organization.id).is("archived_at", null).order("name"),
    access.supabase.from("finance_projects").select("id, name").eq("organization_id", access.organization.id).is("archived_at", null).order("name"),
  ]);
  for (const [label, error] of [
    ["categories", categoriesResult.error],
    ["clients", clientsResult.error],
    ["projects", projectsResult.error],
  ] as const) {
    if (error) throw new Error(`Could not load finance ${label}: ${error.message}`);
  }
  const income = type === "income";
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={income ? "Income" : "Expenses"} title={income ? "Income" : "Expenses"} description={income ? "Track revenue, client payments, and incoming funds." : "Review operating costs and project spending."} actions={<Link href="/invoices" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">View invoices →</Link>} />
      <TransactionTable
        type={type}
        canEdit={access.organization.role === "super_admin"}
        rows={result.rows}
        count={result.count}
        totalPages={result.totalPages}
        filters={result.filters}
        categories={categoriesResult.data ?? []}
        clients={clientsResult.data ?? []}
        projects={projectsResult.data ?? []}
      />
    </div>
  );
}

export async function TransactionEditorPage({ type, id }: { type: "income" | "expense"; id?: string }) {
  const { organization, supabase } = await requireFinanceAdmin();
  if (id && organization.role !== "super_admin") redirect(type === "income" ? "/income" : "/expenses");
  const today = new Date().toISOString().slice(0, 10);
  const [categoriesResult, clientsResult, projectsResult, transactionResult] = await Promise.all([
    supabase.from("finance_categories").select("id, name").eq("organization_id", organization.id).eq("type", type).order("name"),
    supabase.from("finance_clients").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name"),
    supabase.from("finance_projects").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name"),
    id
      ? supabase.from("transactions").select("id, type, description, amount_minor, category_id, client_id, project_id, occurred_on, status, notes, change_reason, deleted_at").eq("organization_id", organization.id).eq("id", id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  for (const [label, error] of [
    ["categories", categoriesResult.error],
    ["clients", clientsResult.error],
    ["projects", projectsResult.error],
    ["transaction", transactionResult.error],
  ] as const) {
    if (error) throw new Error(`Could not load transaction ${label}: ${error.message}`);
  }
  const record = transactionResult.data;
  const initial = record && !record.deleted_at && (
    record.status === "pending" || record.status === "completed" || record.status === "failed"
  ) ? {
    id: record.id,
    description: record.description,
    amount_minor: record.amount_minor,
    category_id: record.category_id,
    client_id: record.client_id,
    project_id: record.project_id,
    occurred_on: record.occurred_on,
    status: record.status,
    notes: record.notes,
    change_reason: record.change_reason,
  } : undefined;
  if (id && (!initial || record?.type !== type)) {
    return <Card><p className="text-sm text-slate-600">This transaction is unavailable.</p></Card>;
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-medium text-indigo-600">{type === "income" ? "Income" : "Expenses"}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{initial ? "Edit transaction" : `Add ${type}`}</h1>
        <p className="mt-1 text-sm text-slate-500">Amounts are stored as exact USD cents.</p>
      </div>
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 bg-white px-5 py-4 sm:px-7">
          <h2 className="text-sm font-semibold text-slate-900">Transaction details</h2>
          <p className="mt-1 text-sm text-slate-500">Add the amount and date, then connect it to a category, client, or project.</p>
        </div>
        <div className="p-5 sm:p-7"><TransactionForm type={type} categories={categoriesResult.data ?? []} clients={clientsResult.data ?? []} projects={projectsResult.data ?? []} today={today} initial={initial} /></div>
      </Card>
    </div>
  );
}
