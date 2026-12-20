"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas";

export type AuthActionState = {
  error: string | null;
  success: string | null;
  fieldErrors: Record<string, string>;
};

const emptyState: AuthActionState = {
  error: null,
  success: null,
  fieldErrors: {},
};

function parseForm<T extends { safeParse: (input: unknown) => { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } }>(
  schema: T,
  formData: FormData,
) {
  const result = schema.safeParse(Object.fromEntries(formData.entries()));

  if (result.success) {
    return { data: result.data, state: null };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return {
    data: null,
    state: { ...emptyState, fieldErrors },
  };
}

function toOrganizationSlug(name: string) {
  const normalized = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

  return `${normalized || "workspace"}-${randomUUID().slice(0, 8)}`;
}

export async function loginAction(
  previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  void previousState;
  const parsed = parseForm(loginSchema, formData);
  if (parsed.state) return parsed.state;
  const { email, password } = parsed.data as { email: string; password: string };
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { ...emptyState, error: "We couldn’t sign you in with those details." };
  }

  redirect("/dashboard");
}

export async function registerAction(
  previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  void previousState;
  const parsed = parseForm(registerSchema, formData);
  if (parsed.state) return parsed.state;
  const { email, password, fullName, organizationName } = parsed.data as {
    email: string;
    password: string;
    fullName: string;
    organizationName: string;
    confirmPassword: string;
  };
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        organization_name: organizationName,
        organization_slug: toOrganizationSlug(organizationName),
      },
    },
  });

  if (error) {
    return { ...emptyState, error: "We couldn’t create your account. Please try again." };
  }

  if (data.session) {
    redirect("/dashboard");
  }

  return {
    ...emptyState,
    success: "If this email can be registered, check your inbox to continue.",
  };
}

export async function forgotPasswordAction(
  previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  void previousState;
  const parsed = parseForm(forgotPasswordSchema, formData);
  if (parsed.state) return parsed.state;
  const { email } = parsed.data as { email: string };
  const supabase = await createServerSupabaseClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: new URL("/auth/confirm?next=/reset-password", siteUrl).toString(),
  });

  if (error) {
    return { ...emptyState, error: "We couldn’t send a reset email. Please try again." };
  }

  return {
    ...emptyState,
    success: "If an account exists for that email, a reset link is on its way.",
  };
}

export async function resetPasswordAction(
  previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  void previousState;
  const parsed = parseForm(resetPasswordSchema, formData);
  if (parsed.state) return parsed.state;
  const { password } = parsed.data as { password: string; confirmPassword: string };
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { ...emptyState, error: "Your reset link may have expired. Request a new one and try again." };
  }

  redirect("/login?password-updated=1");
}

export async function logoutAction() {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(`Could not sign out: ${error.message}`);
  }

  redirect("/login");
}
