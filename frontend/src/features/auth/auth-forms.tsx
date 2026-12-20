"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError } from "@/components/ui/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
  type AuthActionState,
} from "./actions";

const initialState: AuthActionState = {
  error: null,
  success: null,
  fieldErrors: {},
};

export function LoginForm() {
  const [state, action] = useActionState(loginAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="email">Email address</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required error={state.fieldErrors.email} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label htmlFor="password" className="mb-0">Password</Label>
          <Link href="/forgot-password" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            Forgot password?
          </Link>
        </div>
        <Input id="password" name="password" type="password" autoComplete="current-password" required error={state.fieldErrors.password} />
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Signing in...">Sign in</SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, initialState);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="fullName">Your name</Label>
        <Input id="fullName" name="fullName" autoComplete="name" required error={state.fieldErrors.fullName} />
      </div>
      <div>
        <Label htmlFor="organizationName">Business name</Label>
        <Input id="organizationName" name="organizationName" autoComplete="organization" required error={state.fieldErrors.organizationName} />
      </div>
      <div>
        <Label htmlFor="email">Work email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required error={state.fieldErrors.email} />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required error={state.fieldErrors.password} />
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Creating account...">Create account</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="email">Email address</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required error={state.fieldErrors.email} />
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Sending link...">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPasswordAction, initialState);

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required error={state.fieldErrors.password} />
      </div>
      <div>
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required error={state.fieldErrors.confirmPassword} />
      </div>
      <FormError message={state.error} success={state.success} />
      <SubmitButton pendingText="Updating password...">Update password</SubmitButton>
    </form>
  );
}
