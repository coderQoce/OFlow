"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { inviteMemberAction, type UserActionState } from "./actions";

const initialState: UserActionState = { error: null, success: null, fieldErrors: {} };

export function InviteMemberForm() {
  const [state, action] = useActionState(inviteMemberAction, initialState);

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_150px_auto] lg:items-end">
      <div>
        <Label htmlFor="invite-email">Email address</Label>
        <Input id="invite-email" name="email" type="email" required autoComplete="email" error={state.fieldErrors.email} />
      </div>
      <div>
        <Label htmlFor="invite-name">Name <span className="font-normal text-slate-400">(optional)</span></Label>
        <Input id="invite-name" name="fullName" autoComplete="name" error={state.fieldErrors.fullName} />
      </div>
      <div>
        <Label htmlFor="invite-role">Role</Label>
        <select id="invite-role" name="role" defaultValue="user" className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10">
          <option value="admin">Admin</option>
          <option value="staff">Staff</option>
          <option value="user">User</option>
        </select>
      </div>
      <div className="sm:col-span-2 lg:col-span-1">
        <SubmitButton pendingText="Sending...">Invite member</SubmitButton>
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <FormError message={state.error} success={state.success} />
      </div>
    </form>
  );
}
