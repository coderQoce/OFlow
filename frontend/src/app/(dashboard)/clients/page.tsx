import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { saveClientAction } from "@/features/finance/actions";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { RecordForm } from "@/features/finance/record-form";

export default async function ClientsPage() {
  const { organization, supabase } = await requireFinanceAdmin();
  const { data: clients, error } = await supabase.from("finance_clients")
    .select("id, name, billing_email, phone, address, notes, created_at")
    .eq("organization_id", organization.id).is("archived_at", null).order("name");
  if (error) throw new Error(`Could not load clients: ${error.message}`);
  return (
    <div className="space-y-6">
      <header><p className="text-sm font-medium text-indigo-600">Finance</p><h1 className="mt-1 text-2xl font-semibold text-slate-950">Clients</h1><p className="mt-1 text-sm text-slate-500">Manage billing contacts and client details.</p></header>
      <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.5fr)]">
        <Card className="h-fit p-5"><h2 className="mb-4 text-sm font-semibold text-slate-900">Add a client</h2><RecordForm action={saveClientAction} submitLabel="Add client" fields={[
          { name: "name", label: "Client name", type: "text", required: true },
          { name: "billingEmail", label: "Billing email", type: "email" },
          { name: "phone", label: "Phone", type: "text" },
          { name: "address", label: "Address", type: "textarea" },
          { name: "notes", label: "Notes", type: "textarea" },
        ]} /></Card>
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Client directory</h2></div>
          {!clients?.length ? <EmptyState title="No clients added" description="Add a client to associate invoices and transactions." /> : (
            <div className="divide-y divide-slate-100">
              {clients.map((client) => <div key={client.id} className="grid gap-4 p-5 md:grid-cols-[minmax(180px,0.7fr)_minmax(0,1.3fr)]">
                <div><p className="font-semibold text-slate-900">{client.name}</p><p className="mt-1 text-sm text-slate-500">{client.billing_email ?? "No billing email"}</p>{client.phone ? <p className="mt-1 text-xs text-slate-400">{client.phone}</p> : null}</div>
                <details className="group"><summary className="cursor-pointer text-sm font-medium text-indigo-700">Edit client</summary><div className="mt-4"><RecordForm action={saveClientAction} submitLabel="Save client" initial={{ id: client.id, name: client.name, billingEmail: client.billing_email ?? "", phone: client.phone ?? "", address: client.address, notes: client.notes }} fields={[
                  { name: "name", label: "Client name", type: "text", required: true },
                  { name: "billingEmail", label: "Billing email", type: "email" },
                  { name: "phone", label: "Phone", type: "text" },
                  { name: "address", label: "Address", type: "textarea" },
                  { name: "notes", label: "Notes", type: "textarea" },
                ]} /></div></details>
              </div>)}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
