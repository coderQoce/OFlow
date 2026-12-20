"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  removeMemberAction,
  updateMemberProfileAction,
  updateMemberRoleAction,
  updateMemberStatusAction,
  type UserActionState,
} from "./actions";

const initialState: UserActionState = { error: null, success: null, fieldErrors: {} };

type MemberActionsProps = {
  userId: string;
  actorUserId: string;
  actorRole: "super_admin" | "admin" | "staff" | "user";
  targetRole: "super_admin" | "admin" | "staff" | "user";
  targetStatus: "active" | "invited" | "deactivated";
  fullName: string;
};

export function MemberActions({
  userId,
  actorUserId,
  actorRole,
  targetRole,
  targetStatus,
  fullName,
}: MemberActionsProps) {
  const [roleState, roleAction] = useActionState(updateMemberRoleAction, initialState);
  const [statusState, statusAction] = useActionState(updateMemberStatusAction, initialState);
  const [removeState, removeAction] = useActionState(removeMemberAction, initialState);
  const [profileState, profileAction] = useActionState(updateMemberProfileAction, initialState);
  const canRemoveTarget = actorUserId !== userId && (
    actorRole === "super_admin" || (actorRole === "admin" && targetRole !== "super_admin")
  );
  const canEditTarget = actorUserId !== userId && actorRole === "super_admin";

  return (
    <div className="space-y-6">
      {canEditTarget ? (
        <form action={profileAction} className="space-y-3">
          <input type="hidden" name="userId" value={userId} />
          <label htmlFor="member-name" className="block text-sm font-medium text-slate-700">Display name</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input id="member-name" name="fullName" defaultValue={fullName} minLength={2} maxLength={100} required className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 sm:max-w-sm" />
            <SubmitButton pendingText="Saving...">Save name</SubmitButton>
          </div>
          <FormError message={profileState.error} success={profileState.success} />
        </form>
      ) : null}

      <form action={roleAction} className="space-y-3">
        <input type="hidden" name="userId" value={userId} />
        <label htmlFor="member-role" className="block text-sm font-medium text-slate-700">Organization role</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            id="member-role"
            name="role"
            defaultValue={targetRole}
            disabled={!canEditTarget}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 disabled:bg-slate-100 sm:max-w-sm"
          >
            {actorRole === "super_admin" ? <option value="super_admin">Super admin</option> : null}
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
            <option value="user">User</option>
          </select>
          {canEditTarget ? <SubmitButton pendingText="Saving...">Save role</SubmitButton> : null}
        </div>
        <FormError message={roleState.error} success={roleState.success} />
      </form>

      <form action={statusAction} className="space-y-3">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="status" value={targetStatus === "active" ? "deactivated" : "active"} />
        <div>
          <p className="text-sm font-medium text-slate-700">Account access</p>
          <p className="mt-1 text-sm text-slate-500">Current status: <span className="capitalize">{targetStatus}</span></p>
        </div>
        {canEditTarget ? (
          <SubmitButton pendingText="Updating...">
            {targetStatus === "active" ? "Deactivate member" : "Reactivate member"}
          </SubmitButton>
        ) : null}
        <FormError message={statusState.error} success={statusState.success} />
      </form>

      {canRemoveTarget ? (
        <form
          action={removeAction}
          onSubmit={(event) => {
            if (!window.confirm("Remove this member from the organization? This will not delete their OFlow account.")) {
              event.preventDefault();
            }
          }}
          className="border-t border-slate-200 pt-5"
        >
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="confirmation" value="REMOVE" />
          <Button type="submit" variant="secondary" className="border-rose-200 text-rose-700 hover:bg-rose-50">
            Remove from workspace
          </Button>
          <FormError message={removeState.error} success={removeState.success} />
        </form>
      ) : null}
    </div>
  );
}
