"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  changePasswordAction,
  updateAccountEmailAction,
  updateOrganizationAction,
  updateProfileAction,
  type SettingsActionState,
} from "./actions";

const initialState: SettingsActionState = { error: null, success: null, fieldErrors: {} };

export function ProfileSettingsForm({
  fullName,
  avatarUrl,
}: {
  fullName: string;
  avatarUrl: string;
}) {
  const [state, action] = useActionState(updateProfileAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="fullName">Full name</Label>
        <Input id="fullName" name="fullName" defaultValue={fullName} autoComplete="name" required error={state.fieldErrors.fullName} />
      </div>
      <div>
        <Label htmlFor="avatarUrl">Avatar URL <span className="font-normal text-slate-400">(optional)</span></Label>
        <Input id="avatarUrl" name="avatarUrl" type="url" defaultValue={avatarUrl} placeholder="https://example.com/avatar.png" error={state.fieldErrors.avatarUrl} />
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Saving...">Save profile</SubmitButton>
    </form>
  );
}

export function AccountEmailForm({ email }: { email: string }) {
  const [state, action] = useActionState(updateAccountEmailAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="email">Email address</Label>
        <Input id="email" name="email" type="email" defaultValue={email} autoComplete="email" required error={state.fieldErrors.email} />
        <p className="mt-1 text-xs text-slate-500">A confirmation email will be sent before the change takes effect.</p>
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Updating...">Update email</SubmitButton>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="currentPassword">Current password</Label>
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required error={state.fieldErrors.currentPassword} />
      </div>
      <div>
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required error={state.fieldErrors.password} />
      </div>
      <div>
        <Label htmlFor="confirmPassword">Confirm new password</Label>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required error={state.fieldErrors.confirmPassword} />
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Updating...">Change password</SubmitButton>
    </form>
  );
}

export function BusinessSettingsForm({
  name,
  slug,
}: {
  name: string;
  slug: string;
}) {
  const [state, action] = useActionState(updateOrganizationAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="name">Business name</Label>
        <Input id="name" name="name" defaultValue={name} required error={state.fieldErrors.name} />
      </div>
      <div>
        <Label htmlFor="slug">Workspace URL slug</Label>
        <Input id="slug" name="slug" defaultValue={slug} required error={state.fieldErrors.slug} />
        <p className="mt-1 text-xs text-slate-500">Use lowercase letters, numbers, and hyphens.</p>
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Saving...">Save business settings</SubmitButton>
    </form>
  );
}
