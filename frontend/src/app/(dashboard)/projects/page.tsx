import Link from "next/link";
import { Plus, BriefcaseBusiness } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProjectForm } from "@/features/finance/project-form";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { formatUsdMinor } from "@/lib/money";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ProjectsPage() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) return null;
  const supabase = await createServerSupabaseClient();
  const canManage = organization.role === "super_admin" || organization.role === "admin";
  const [projectsResult, clientsResult, membersResult] = await Promise.all([
    supabase.from("finance_projects").select("id, name, client_id, status, budget_minor, linked_repo_names, description, updated_at")
      .eq("organization_id", organization.id).is("archived_at", null).order("updated_at", { ascending: false }),
    canManage ? supabase.from("finance_clients").select("id, name").eq("organization_id", organization.id).is("archived_at", null).order("name")
      : Promise.resolve({ data: [], error: null }),
    canManage ? supabase.from("organization_members").select("user_id").eq("organization_id", organization.id).eq("status", "active")
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (projectsResult.error) throw new Error(`Could not load projects: ${projectsResult.error.message}`);
  if (clientsResult.error) throw new Error(`Could not load project clients: ${clientsResult.error.message}`);
  if (membersResult.error) throw new Error(`Could not load project members: ${membersResult.error.message}`);
  const members = membersResult.data ?? [];
  const profilesResult = members.length
    ? await supabase.from("profiles").select("user_id, full_name, email").in("user_id", members.map((member) => member.user_id))
    : { data: [], error: null };
  if (profilesResult.error) throw new Error(`Could not load member profiles: ${profilesResult.error.message}`);
  const memberOptions = (profilesResult.data ?? []).map((profile) => ({
    id: profile.user_id,
    name: profile.full_name,
    email: profile.email ?? "",
  }));
  const clientNames = new Map((clientsResult.data ?? []).map((client) => [client.id, client.name]));

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium text-indigo-600">Workspace</p><h1 className="mt-1 text-2xl font-semibold text-slate-950">Projects</h1><p className="mt-1 text-sm text-slate-500">See delivery progress, financial performance, and linked engineering activity.</p></div>
        {canManage ? <a href="#project-form" className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"><Plus size={16} /> New project</a> : null}
      </header>
      {canManage ? <Card id="project-form" className="p-5 sm:p-6">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">Create a project</h2>
        <ProjectForm clients={clientsResult.data ?? []} members={memberOptions} />
      </Card> : null}
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold text-slate-900">Project portfolio</h2><span className="text-sm text-slate-500">{projectsResult.data?.length ?? 0} projects</span></div>
        {!projectsResult.data?.length ? <Card><EmptyState title="No projects available" description={canManage ? "Create your first project to start tracking budget and delivery." : "Projects assigned to you will appear here."} /></Card> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projectsResult.data.map((project) => <Link key={project.id} href={`/projects/${project.id}`} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
              <div className="flex items-start justify-between"><span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><BriefcaseBusiness size={19} /></span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{project.status.replaceAll("_", " ")}</span></div>
              <h3 className="mt-4 font-semibold text-slate-950 group-hover:text-indigo-700">{project.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{project.client_id ? clientNames.get(project.client_id) ?? "Client" : "No client"} · {project.linked_repo_names.length} repositories</p>
              {canManage ? <p className="mt-4 text-xs text-slate-400">Budget {formatUsdMinor(project.budget_minor)}</p> : null}
            </Link>)}
          </div>
        )}
      </section>
    </div>
  );
}
