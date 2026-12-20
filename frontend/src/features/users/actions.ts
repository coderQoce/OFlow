"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { canAssignRole, canManageMember } from "@/lib/permissions";
import { writeActivityLog } from "@/lib/activity/log";
import {
  inviteMemberSchema,
  removeMemberSchema,
  updateMemberProfileSchema,
  updateMemberRoleSchema,
  updateMemberStatusSchema,
} from "./schemas";

export type UserActionState = {
  error: string | null;
  success: string | null;
  fieldErrors: Record<string, string>;
};

const emptyState: UserActionState = { error: null, success: null, fieldErrors: {} };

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

async function getManagerContext() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);

  if (!organization) throw new Error("An active organization is required to manage its members.");
  if (organization.role !== "super_admin" && organization.role !== "admin") {
    throw new Error("You do not have permission to manage organization members.");
  }

  return { user, organization, supabase: await createServerSupabaseClient() };
}

async function getTargetMember(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  organizationId: string,
  userId: string,
) {
  const { data: member, error } = await supabase
    .from("organization_members")
    .select("user_id, role, status")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load the organization member: ${error.message}`);
  if (!member) throw new Error("That user is not a member of this organization.");
  return member;
}

async function ensureNotLastSuperAdmin(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  organizationId: string,
  targetRole: string,
) {
  if (targetRole !== "super_admin") return;
  const { count, error } = await supabase
    .from("organization_members")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("role", "super_admin")
    .eq("status", "active");

  if (error) throw new Error(`Could not verify organization ownership: ${error.message}`);
  if ((count ?? 0) <= 1) throw new Error("The organization must keep at least one active super admin.");
}

export async function inviteMemberAction(
  previousState: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void previousState;
  const parsed = parseForm(inviteMemberSchema, formData);
  if (parsed.state) return parsed.state;
  const { email, fullName, role } = parsed.data as {
    email: string;
    fullName?: string;
    role: "admin" | "staff" | "user";
  };
  const { user, organization, supabase } = await getManagerContext();

  if (!canAssignRole(organization.role, role)) {
    return { ...emptyState, error: "You cannot assign a role above your own." };
  }

  const admin = createAdminSupabaseClient();
  const { data: existingProfile, error: existingProfileError } = await admin
    .from("profiles")
    .select("user_id")
    .eq("email", email)
    .maybeSingle();

  if (existingProfileError) {
    return { ...emptyState, error: `Could not verify the invited account: ${existingProfileError.message}` };
  }

  if (existingProfile) {
    const { data: existingMembership, error: membershipLookupError } = await supabase
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", organization.id)
      .eq("user_id", existingProfile.user_id)
      .maybeSingle();

    if (membershipLookupError) {
      return { ...emptyState, error: `Could not verify workspace membership: ${membershipLookupError.message}` };
    }
    if (existingMembership) {
      return { ...emptyState, error: "This account is already a member of the workspace." };
    }

    const { error: addExistingError } = await supabase.from("organization_members").insert({
      organization_id: organization.id,
      user_id: existingProfile.user_id,
      role,
      status: "active",
    });

    if (addExistingError) {
      return { ...emptyState, error: `Could not add the existing account: ${addExistingError.message}` };
    }

    await writeActivityLog(supabase, {
      organizationId: organization.id,
      actorId: user.id,
      action: "member_added",
      entityType: "organization_member",
      entityId: existingProfile.user_id,
      metadata: { email, role },
    });
    revalidatePath("/users");
    return { ...emptyState, success: "Existing OFlow user added to the workspace." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName ?? "" },
    redirectTo: new URL("/auth/confirm?next=/dashboard", siteUrl).toString(),
  });

  if (error || !data.user) {
    return { ...emptyState, error: error?.message ?? "The invitation could not be created." };
  }

  const { error: membershipError } = await supabase.from("organization_members").insert({
    organization_id: organization.id,
    user_id: data.user.id,
    role,
    status: "invited",
    joined_at: null,
    invited_at: new Date().toISOString(),
  });

  if (membershipError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(data.user.id);
    if (cleanupError) {
      throw new Error(`Invitation membership failed (${membershipError.message}); cleanup also failed (${cleanupError.message}).`);
    }
    return { ...emptyState, error: `The invitation could not be added to this workspace: ${membershipError.message}` };
  }

  await writeActivityLog(supabase, {
    organizationId: organization.id,
    actorId: user.id,
    action: "member_invited",
    entityType: "organization_member",
    entityId: data.user.id,
    metadata: { email, role },
  });
  revalidatePath("/users");
  return { ...emptyState, success: "Invitation sent." };
}

export async function updateMemberRoleAction(
  previousState: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void previousState;
  const parsed = parseForm(updateMemberRoleSchema, formData);
  if (parsed.state) return parsed.state;
  const { userId, role } = parsed.data as { userId: string; role: "super_admin" | "admin" | "staff" | "user" };
  const { user, organization, supabase } = await getManagerContext();
  if (organization.role !== "super_admin") return { ...emptyState, error: "Only a super admin can edit member roles." };
  const target = await getTargetMember(supabase, organization.id, userId);

  if (!canManageMember(organization.role, target.role, user.id, target.user_id)) {
    return { ...emptyState, error: "You do not have permission to change this member’s role." };
  }
  if (!canAssignRole(organization.role, role)) {
    return { ...emptyState, error: "You cannot assign a role above your own." };
  }
  if (target.role === "super_admin" && role !== "super_admin") {
    await ensureNotLastSuperAdmin(supabase, organization.id, target.role);
  }

  const { error } = await supabase
    .from("organization_members")
    .update({ role })
    .eq("organization_id", organization.id)
    .eq("user_id", userId);

  if (error) return { ...emptyState, error: `Role update failed: ${error.message}` };

  await writeActivityLog(supabase, {
    organizationId: organization.id,
    actorId: user.id,
    action: "member_role_updated",
    entityType: "organization_member",
    entityId: userId,
    metadata: { previousRole: target.role, role },
  });
  revalidatePath("/users");
  revalidatePath(`/users/${userId}`);
  return { ...emptyState, success: "Member role updated." };
}

export async function updateMemberProfileAction(
  previousState: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void previousState;
  const parsed = parseForm(updateMemberProfileSchema, formData);
  if (parsed.state) return parsed.state;
  const { userId, fullName } = parsed.data as { userId: string; fullName: string };
  const { user, organization, supabase } = await getManagerContext();
  if (organization.role !== "super_admin") return { ...emptyState, error: "Only a super admin can edit member profiles." };
  const target = await getTargetMember(supabase, organization.id, userId);

  if (!canManageMember(organization.role, target.role, user.id, target.user_id)) {
    return { ...emptyState, error: "You do not have permission to edit this member." };
  }

  const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("user_id", userId);
  if (error) return { ...emptyState, error: `Profile update failed: ${error.message}` };

  await writeActivityLog(supabase, {
    organizationId: organization.id,
    actorId: user.id,
    action: "member_profile_updated",
    entityType: "organization_member",
    entityId: userId,
  });
  revalidatePath("/users");
  revalidatePath(`/users/${userId}`);
  return { ...emptyState, success: "Member profile updated." };
}

export async function updateMemberStatusAction(
  previousState: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void previousState;
  const parsed = parseForm(updateMemberStatusSchema, formData);
  if (parsed.state) return parsed.state;
  const { userId, status } = parsed.data as { userId: string; status: "active" | "deactivated" };
  const { user, organization, supabase } = await getManagerContext();
  if (organization.role !== "super_admin") return { ...emptyState, error: "Only a super admin can change member access." };
  const target = await getTargetMember(supabase, organization.id, userId);

  if (!canManageMember(organization.role, target.role, user.id, target.user_id)) {
    return { ...emptyState, error: "You do not have permission to change this member’s status." };
  }
  if (target.role === "super_admin" && status === "deactivated") {
    await ensureNotLastSuperAdmin(supabase, organization.id, target.role);
  }

  const { error } = await supabase
    .from("organization_members")
    .update({ status })
    .eq("organization_id", organization.id)
    .eq("user_id", userId);
  if (error) return { ...emptyState, error: `Member status update failed: ${error.message}` };

  await writeActivityLog(supabase, {
    organizationId: organization.id,
    actorId: user.id,
    action: status === "active" ? "member_reactivated" : "member_deactivated",
    entityType: "organization_member",
    entityId: userId,
    metadata: { previousStatus: target.status, status },
  });
  revalidatePath("/users");
  revalidatePath(`/users/${userId}`);
  return { ...emptyState, success: status === "active" ? "Member reactivated." : "Member deactivated." };
}

export async function removeMemberAction(
  previousState: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  void previousState;
  const parsed = parseForm(removeMemberSchema, formData);
  if (parsed.state) return parsed.state;
  const { userId } = parsed.data as { userId: string; confirmation: "REMOVE" };
  const { user, organization, supabase } = await getManagerContext();
  const target = await getTargetMember(supabase, organization.id, userId);

  if (!canManageMember(organization.role, target.role, user.id, target.user_id)) {
    return { ...emptyState, error: "You do not have permission to remove this member." };
  }
  if (target.role === "super_admin") {
    await ensureNotLastSuperAdmin(supabase, organization.id, target.role);
  }

  const { error } = await supabase
    .from("organization_members")
    .delete()
    .eq("organization_id", organization.id)
    .eq("user_id", userId);
  if (error) return { ...emptyState, error: `Member removal failed: ${error.message}` };

  await writeActivityLog(supabase, {
    organizationId: organization.id,
    actorId: user.id,
    action: "member_removed",
    entityType: "organization_member",
    entityId: userId,
    metadata: { previousRole: target.role, previousStatus: target.status },
  });
  revalidatePath("/users");
  redirect("/users?notice=member-removed");
}
