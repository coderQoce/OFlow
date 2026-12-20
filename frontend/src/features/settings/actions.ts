"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { writeActivityLog } from "@/lib/activity/log";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  accountEmailSchema,
  changePasswordSchema,
  organizationSettingsSchema,
  profileSettingsSchema,
} from "./schemas";

export type SettingsActionState = {
  error: string | null;
  success: string | null;
  fieldErrors: Record<string, string>;
};

const emptyState: SettingsActionState = { error: null, success: null, fieldErrors: {} };

function parseForm<T extends { safeParse: (input: unknown) => { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } }>(
  schema: T,
  formData: FormData,
) {
  const result = schema.safeParse(Object.fromEntries(formData.entries()));
  if (result.success) return { data: result.data, state: null };

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) fieldErrors[field] = issue.message;
  }
  return { data: null, state: { ...emptyState, fieldErrors } };
}

export async function updateProfileAction(
  previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  void previousState;
  const parsed = parseForm(profileSettingsSchema, formData);
  if (parsed.state) return parsed.state;
  const { fullName, avatarUrl } = parsed.data as { fullName: string; avatarUrl?: string };
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (organization?.role !== "super_admin") {
    return { ...emptyState, error: "Only a super admin can edit profiles." };
  }
  const supabase = await createServerSupabaseClient();
  const { error: authError } = await supabase.auth.updateUser({
    data: { full_name: fullName, avatar_url: avatarUrl || null },
  });

  if (authError) {
    return { ...emptyState, error: `Profile update failed: ${authError.message}` };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ full_name: fullName, avatar_url: avatarUrl || null })
    .eq("user_id", user.id);

  if (profileError) {
    return { ...emptyState, error: `Authentication profile updated, but the profile record could not be synchronized: ${profileError.message}` };
  }

  revalidatePath("/settings/profile");
  revalidatePath("/dashboard");
  return { ...emptyState, success: "Profile updated." };
}

export async function updateAccountEmailAction(
  previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  void previousState;
  const parsed = parseForm(accountEmailSchema, formData);
  if (parsed.state) return parsed.state;
  const { email } = parsed.data as { email: string };
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({ email });

  if (error) return { ...emptyState, error: `Email update failed: ${error.message}` };
  return {
    ...emptyState,
    success: "Check your inbox to confirm the new email address.",
  };
}

export async function changePasswordAction(
  previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  void previousState;
  const parsed = parseForm(changePasswordSchema, formData);
  if (parsed.state) return parsed.state;
  const { currentPassword, password } = parsed.data as {
    currentPassword: string;
    password: string;
    confirmPassword: string;
  };
  const user = await requireCurrentUser();
  if (!user.email) return { ...emptyState, error: "A verified email is required to change this password." };

  const supabase = await createServerSupabaseClient();
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (verifyError) return { ...emptyState, error: "Your current password is incorrect." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ...emptyState, error: `Password update failed: ${error.message}` };

  revalidatePath("/settings/security");
  return { ...emptyState, success: "Password updated." };
}

export async function updateOrganizationAction(
  previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  void previousState;
  const parsed = parseForm(organizationSettingsSchema, formData);
  if (parsed.state) return parsed.state;
  const { name, slug } = parsed.data as { name: string; slug: string };
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);

  if (!organization) return { ...emptyState, error: "No active organization was found." };
  if (organization.role !== "super_admin") {
    return { ...emptyState, error: "Only an organization super admin can update business settings." };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("organizations")
    .update({ name, slug })
    .eq("id", organization.id)
    .select("id")
    .maybeSingle();

  if (error) return { ...emptyState, error: `Business settings update failed: ${error.message}` };
  if (!data) return { ...emptyState, error: "Business settings were not updated." };

  await writeActivityLog(supabase, {
    organizationId: organization.id,
    actorId: user.id,
    action: "organization_updated",
    entityType: "organization",
    entityId: organization.id,
  });
  revalidatePath("/settings/business");
  revalidatePath("/dashboard");
  return { ...emptyState, success: "Business settings updated." };
}
