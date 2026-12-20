"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const notificationIdSchema = z.object({ notificationId: z.string().uuid() });

async function getNotificationContext() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) throw new Error("An active organization is required to manage notifications.");
  return { user, organization, supabase: await createServerSupabaseClient() };
}

export async function markNotificationRead(input: unknown) {
  const parsed = notificationIdSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid notification." };

  const { user, organization, supabase } = await getNotificationContext();
  const { data, error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data.notificationId)
    .eq("organization_id", organization.id)
    .eq("user_id", user.id)
    .is("read_at", null)
    .select("id")
    .maybeSingle();

  if (error) return { error: `Could not mark notification as read: ${error.message}` };
  revalidatePath("/dashboard");
  return { error: null, updated: Boolean(data) };
}

export async function markAllNotificationsRead() {
  const { user, organization, supabase } = await getNotificationContext();
  const { data, error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("organization_id", organization.id)
    .eq("user_id", user.id)
    .is("read_at", null)
    .select("id");

  if (error) return { error: `Could not mark notifications as read: ${error.message}` };
  revalidatePath("/dashboard");
  return { error: null, updated: data.length };
}
