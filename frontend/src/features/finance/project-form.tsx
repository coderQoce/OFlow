"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatUsdMinor } from "@/lib/money";
import { saveProjectAction, type FinanceActionState } from "./actions";

type ProjectInitial = {
  id: string;
  name: string;
  client_id: string | null;
  budget_minor: number;
  status: string;
  description: string;
  linked_repo_names: string[];
  assigned_user_ids: string[];
};

export function ProjectForm({
  clients,
  members,
  initial,
}: {
  clients: { id: string; name: string }[];
  members: { id: string; name: string; email: string }[];
  initial?: ProjectInitial;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(saveProjectAction, {});
  const [assignees, setAssignees] = useState(initial?.assigned_user_ids ?? []);
  const router = useRouter();

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  return (
    <form action={action} className="space-y-4">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="assignedUserIds" value={JSON.stringify(assignees)} />
      {state.error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p> : null}
      {state.success ? <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p> : null}
      <label className="block text-sm font-medium text-slate-700">Project name<Input required name="name" maxLength={160} defaultValue={initial?.name} className="mt-1.5" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">Client
          <select name="clientId" defaultValue={initial?.client_id ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"><option value="">No client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select>
        </label>
        <label className="block text-sm font-medium text-slate-700">Budget (USD)<Input name="budget" required inputMode="decimal" defaultValue={initial ? formatUsdMinor(initial.budget_minor).replace("$", "").replaceAll(",", "") : "0.00"} className="mt-1.5" /></label>
        <label className="block text-sm font-medium text-slate-700">Status
          <select name="status" defaultValue={initial?.status ?? "planned"} className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">{["planned", "active", "on_hold", "completed", "cancelled"].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select>
        </label>
        <label className="block text-sm font-medium text-slate-700">Linked GitHub repositories
          <Input name="repositories" placeholder="owner/repository, owner/another-repo" defaultValue={initial?.linked_repo_names.join(", ") ?? ""} className="mt-1.5" />
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-700">Description<textarea name="description" rows={3} maxLength={2000} defaultValue={initial?.description ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
      <label className="block text-sm font-medium text-slate-700">Assigned team members
        <select multiple value={assignees} onChange={(event) => setAssignees(Array.from(event.currentTarget.selectedOptions, (option) => option.value))} className="mt-1.5 min-h-28 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">
          {members.map((member) => <option key={member.id} value={member.id}>{member.name || member.email} · {member.email}</option>)}
        </select>
        <span className="mt-1 block text-xs text-slate-500">Hold Ctrl (Windows) or Command (Mac) to select several people.</span>
      </label>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : initial ? "Save project" : "Create project"}</Button>
    </form>
  );
}
