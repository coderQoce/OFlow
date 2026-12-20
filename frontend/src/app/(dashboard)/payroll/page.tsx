import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { savePayrollAction } from "@/features/finance/actions";
import { RecordForm } from "@/features/finance/record-form";
import { PayrollEditDialog } from "@/features/finance/payroll-edit-dialog";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatUsdMinor } from "@/lib/money";

export default async function PayrollPage() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) return null;
  const supabase = await createServerSupabaseClient();
  const canManage = organization.role === "super_admin";
  const [entriesResult, membersResult] = await Promise.all([
    supabase.from("finance_payroll_entries").select("id, user_id, amount_minor, period_start, period_end, paid_on, status, notes")
      .eq("organization_id", organization.id).order("period_start", { ascending: false }).limit(100),
    canManage
      ? supabase.from("organization_members").select("user_id").eq("organization_id", organization.id).eq("status", "active")
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (entriesResult.error) throw new Error(`Could not load payroll: ${entriesResult.error.message}`);
  if (membersResult.error) throw new Error(`Could not load payroll members: ${membersResult.error.message}`);
  const userIds = [...new Set((entriesResult.data ?? []).map((entry) => entry.user_id).concat((membersResult.data ?? []).map((member) => member.user_id)))];
  const profilesResult = userIds.length
    ? await supabase.from("profiles").select("user_id, full_name, email").in("user_id", userIds)
    : { data: [], error: null };
  if (profilesResult.error) throw new Error(`Could not load payroll profile details: ${profilesResult.error.message}`);
  const profiles = new Map((profilesResult.data ?? []).map((profile) => [profile.user_id, profile]));
  const memberOptions = (membersResult.data ?? []).map((member) => {
    const profile = profiles.get(member.user_id);
    return { value: member.user_id, label: `${profile?.full_name || profile?.email || member.user_id}` };
  });
  const fields = [
    { name: "userId", label: "Team member", type: "select" as const, required: true, options: memberOptions },
    { name: "amount", label: "Amount (USD)", type: "money" as const, required: true },
    { name: "periodStart", label: "Period starts", type: "date" as const, required: true },
    { name: "periodEnd", label: "Period ends", type: "date" as const, required: true },
    { name: "paidOn", label: "Paid on", type: "date" as const },
    { name: "status", label: "Status", type: "select" as const, required: true, defaultValue: "planned", options: ["planned", "paid", "void"].map((status) => ({ value: status, label: status })) },
    { name: "notes", label: "Notes", type: "textarea" as const },
  ];

  return (
    <div className="space-y-6">
      <header><p className="text-sm font-medium text-indigo-600">Finance</p><h1 className="mt-1 text-2xl font-semibold text-slate-950">Payroll</h1><p className="mt-1 text-sm text-slate-500">{canManage ? "Manage confidential team payroll entries." : "Your own payroll records."}</p></header>
      {canManage ? <Card className="p-5"><h2 className="mb-4 text-sm font-semibold text-slate-900">Add payroll entry</h2><RecordForm action={savePayrollAction} fields={fields} submitLabel="Add payroll entry" /></Card> : null}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Payroll history</h2></div>
        {!entriesResult.data?.length ? <EmptyState title="No payroll entries" description={canManage ? "Add an entry when you are ready to track payroll." : "Your payroll records will appear here when available."} /> : (
          <div className="divide-y divide-slate-100">
            {entriesResult.data.map((entry) => <div key={entry.id} className="px-5 py-4">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><p className="font-medium text-slate-900">{profiles.get(entry.user_id)?.full_name || profiles.get(entry.user_id)?.email || "Team member"}</p><p className="mt-1 text-sm text-slate-500">{entry.period_start} – {entry.period_end} · {entry.status}{entry.paid_on ? ` · Paid ${entry.paid_on}` : ""}</p>{entry.notes ? <p className="mt-1 break-words text-sm text-slate-500">{entry.notes}</p> : null}</div>
                <div className="flex items-center justify-between gap-4 sm:justify-end"><p className="font-semibold tabular-nums text-slate-900">{formatUsdMinor(entry.amount_minor)}</p>{canManage ? <PayrollEditDialog initial={{ id: entry.id, userId: entry.user_id, amount: (entry.amount_minor / 100).toFixed(2), periodStart: entry.period_start, periodEnd: entry.period_end, paidOn: entry.paid_on ?? "", status: entry.status, notes: entry.notes ?? "" }} fields={fields} /> : null}</div>
              </div>
            </div>)}
          </div>
        )}
      </Card>
    </div>
  );
}
