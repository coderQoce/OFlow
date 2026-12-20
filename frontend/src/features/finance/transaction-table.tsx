"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ChevronLeft, ChevronRight, Plus, Search, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { formatUsdMinor } from "@/lib/money";
import { softDeleteTransactionAction, type FinanceActionState } from "./actions";
import type { TransactionQuery } from "./transactions-query";
import { transactionSearchParams } from "./transaction-search-params";

type TransactionListProps = {
  type: "income" | "expense";
  canEdit: boolean;
  rows: {
    id: string;
    description: string;
    amount_minor: number;
    status: string;
    occurred_on: string;
    categoryName: string;
    clientName: string;
    projectName: string;
  }[];
  count: number;
  totalPages: number;
  filters: TransactionQuery;
  categories: { id: string; name: string }[];
  clients: { id: string; name: string }[];
  projects: { id: string; name: string }[];
};

function RemoveTransactionButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(softDeleteTransactionAction, {});
  const router = useRouter();
  const reasonRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  return (
    <form action={action} onSubmit={(event) => {
      const reason = window.prompt("Why are you removing this transaction?");
      if (!reason?.trim()) {
        event.preventDefault();
        return;
      }
      if (reasonRef.current) reasonRef.current.value = reason.trim();
    }}>
      <input type="hidden" name="id" value={id} />
      <input ref={reasonRef} type="hidden" name="reason" defaultValue="" />
      <button type="submit" disabled={pending} className="rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50" aria-label="Remove transaction">
        <Trash2 size={16} aria-hidden="true" />
      </button>
      {state.error ? <span role="alert" className="sr-only">{state.error}</span> : null}
    </form>
  );
}

export function TransactionTable({ type, canEdit, rows, count, totalPages, filters, categories, clients, projects }: TransactionListProps) {
  const base = type === "income" ? "/income" : "/expenses";
  const exportQuery = transactionSearchParams(filters, 1);
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <form action={base} method="get" className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Search description</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input name="q" defaultValue={filters.q} placeholder="Search descriptions" className="h-9 w-56 rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-indigo-500" />
          </label>
          <select name="status" defaultValue={filters.status ?? ""} className="h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-600">
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
          <select name="category" defaultValue={filters.category ?? ""} className="h-9 max-w-36 rounded-lg border border-slate-200 px-2 text-sm text-slate-600">
            <option value="">All categories</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <select name="client" defaultValue={filters.client ?? ""} className="h-9 max-w-36 rounded-lg border border-slate-200 px-2 text-sm text-slate-600">
            <option value="">All clients</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
          <select name="project" defaultValue={filters.project ?? ""} className="h-9 max-w-36 rounded-lg border border-slate-200 px-2 text-sm text-slate-600">
            <option value="">All projects</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <input aria-label="From date" type="date" name="from" defaultValue={filters.from} className="h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-600" />
          <input aria-label="To date" type="date" name="to" defaultValue={filters.to} className="h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-600" />
          <select name="sort" defaultValue={filters.sort} className="h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-600" aria-label="Sort by">
            <option value="occurred_on">Date</option>
            <option value="amount_minor">Amount</option>
            <option value="description">Description</option>
            <option value="created_at">Created</option>
          </select>
          <select name="order" defaultValue={filters.order} className="h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-600" aria-label="Sort direction">
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
          <button type="submit" className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-700">Filter</button>
        </form>
        <div className="flex items-center gap-2">
          <a href={`${base}/export?${exportQuery}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 hover:bg-slate-50">
            <ArrowDownToLine size={15} aria-hidden="true" /> CSV
          </a>
          <Link href={`${base}/new`} className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white hover:bg-indigo-700">
            <Plus size={16} aria-hidden="true" /> Add {type}
          </Link>
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={`No ${type} found`} description="Try adjusting the filters or add your first transaction." />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-210 w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Client / project</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      {canEdit ? <Link href={`${base}/${row.id}`} className="font-medium text-slate-900 hover:text-indigo-700">{row.description}</Link> : <span className="font-medium text-slate-900">{row.description}</span>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{row.categoryName}</td>
                    <td className="px-5 py-3.5">
                      <span className="block text-slate-700">{row.clientName || "—"}</span>
                      <span className="mt-0.5 block text-xs text-slate-400">{row.projectName}</span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${row.occurred_on}T00:00:00Z`))}</td>
                    <td className="px-5 py-3.5"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{row.status}</span></td>
                    <td className={`px-5 py-3.5 text-right font-semibold tabular-nums ${type === "income" ? "text-emerald-700" : "text-slate-900"}`}>{formatUsdMinor(row.amount_minor)}</td>
                    <td className="px-4 py-3.5 text-right">{canEdit ? <RemoveTransactionButton id={row.id} /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
            <span>{count.toLocaleString()} transactions</span>
            <div className="flex items-center gap-2">
              <span>Page {filters.page} of {totalPages}</span>
              {filters.page > 1 ? <Link aria-label="Previous page" href={`${base}?${transactionSearchParams(filters, filters.page - 1)}`} className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50"><ChevronLeft size={16} /></Link> : null}
              {filters.page < totalPages ? <Link aria-label="Next page" href={`${base}?${transactionSearchParams(filters, filters.page + 1)}`} className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50"><ChevronRight size={16} /></Link> : null}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
