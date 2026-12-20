import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { OrganizationRole } from "@/types/database";

export type CurrentOrganization = {
  id: string;
  name: string;
  slug: string;
  role: OrganizationRole;
  user: User;
};

export const getCurrentOrganization = cache(async function getCurrentOrganization(user: User): Promise<CurrentOrganization | null> {
  const supabase = await createServerSupabaseClient();
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw new Error(`Could not resolve the current organization membership: ${membershipError.message}`);
  }
  if (!membership) return null;

  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("id, name, slug")
    .eq("id", membership.organization_id)
    .single();

  if (organizationError) {
    throw new Error(`Could not load the current organization: ${organizationError.message}`);
  }

  return { ...organization, role: membership.role, user };
});
