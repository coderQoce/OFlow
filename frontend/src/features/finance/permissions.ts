import { redirect } from "next/navigation";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function requireFinanceAdmin() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);

  if (!organization) redirect("/register");
  if (organization.role !== "super_admin" && organization.role !== "admin") redirect("/dashboard");

  const supabase = await createServerSupabaseClient();
  return { user, organization, supabase };
}

export async function requireProjectAccess(projectId: string) {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) redirect("/register");

  const supabase = await createServerSupabaseClient();
  const { data: project, error } = await supabase
    .from("finance_projects")
    .select("id, name, client_id, status, budget_minor, linked_repo_names, description")
    .eq("organization_id", organization.id)
    .eq("id", projectId)
    .maybeSingle();

  if (error) throw new Error(`Could not load project: ${error.message}`);
  if (!project) redirect("/projects");
  return { user, organization, supabase, project };
}
