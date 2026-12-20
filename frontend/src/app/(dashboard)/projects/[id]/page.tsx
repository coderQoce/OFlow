import Link from "next/link";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { ProjectForm } from "@/features/finance/project-form";
import { requireProjectAccess } from "@/features/finance/permissions";
import { formatUsdMinor } from "@/lib/money";

const commitListSchema = z.array(z.object({
  sha: z.string(),
  html_url: z.string().url(),
  commit: z.object({
    message: z.string(),
    author: z.object({ name: z.string(), date: z.string() }).nullable(),
  }),
  author: z.object({ login: z.string(), avatar_url: z.string().url() }).nullable(),
})).max(5);

async function loadRepositoryActivity(repository: string) {
  const [owner, name] = repository.split("/");
  try {
    const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/commits?per_page=5`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) return { repository, error: response.status === 404 ? "Repository is private or unavailable." : `GitHub returned ${response.status}.`, commits: [] };
    const payload: unknown = await response.json();
    const parsed = commitListSchema.safeParse(payload);
    if (!parsed.success) return { repository, error: "GitHub returned an unexpected response.", commits: [] };
    return { repository, error: null, commits: parsed.data };
  } catch (error) {
    return { repository, error: error instanceof Error ? error.message : "Could not reach GitHub.", commits: [] };
  }
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireProjectAccess(id);
  const canManage = access.organization.role === "super_admin" || access.organization.role === "admin";
  const canEdit = access.organization.role === "super_admin";
  const [clientResult, financeResult, assignmentsResult, membersResult, clientsResult] = await Promise.all([
    access.project.client_id
      ? access.supabase.from("finance_clients").select("id, name").eq("organization_id", access.organization.id).eq("id", access.project.client_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    canManage
      ? access.supabase.rpc("get_project_finance", { target_org_id: access.organization.id })
      : Promise.resolve({ data: [], error: null }),
    canManage
      ? access.supabase.from("finance_project_members").select("user_id").eq("organization_id", access.organization.id).eq("project_id", id)
      : Promise.resolve({ data: [], error: null }),
    canManage
      ? access.supabase.from("organization_members").select("user_id").eq("organization_id", access.organization.id).eq("status", "active")
      : Promise.resolve({ data: [], error: null }),
    canManage
      ? access.supabase.from("finance_clients").select("id, name").eq("organization_id", access.organization.id).is("archived_at", null).order("name")
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (clientResult.error) throw new Error(`Could not load project client: ${clientResult.error.message}`);
  if (financeResult.error) throw new Error(`Could not load project finances: ${financeResult.error.message}`);
  if (assignmentsResult.error) throw new Error(`Could not load project assignments: ${assignmentsResult.error.message}`);
  if (membersResult.error) throw new Error(`Could not load active members: ${membersResult.error.message}`);
  if (clientsResult.error) throw new Error(`Could not load project clients: ${clientsResult.error.message}`);

  const profilesResult = canManage && membersResult.data?.length
    ? await access.supabase.from("profiles").select("user_id, full_name, email").in("user_id", membersResult.data.map((member) => member.user_id))
    : { data: [], error: null };
  if (profilesResult.error) throw new Error(`Could not load member profiles: ${profilesResult.error.message}`);
  const memberOptions = (profilesResult.data ?? []).map((profile) => ({ id: profile.user_id, name: profile.full_name, email: profile.email ?? "" }));
  const finance = financeResult.data?.find((row) => row.project_id === access.project.id);
  const githubActivity = await Promise.all(access.project.linked_repo_names.map(loadRepositoryActivity));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/projects" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← Projects</Link>
        <div className="mt-3 flex flex-wrap items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight text-slate-950">{access.project.name}</h1><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{access.project.status.replaceAll("_", " ")}</span></div>
        <p className="mt-1 text-sm text-slate-500">{clientResult.data?.name ?? "No client"} · {access.project.linked_repo_names.length} linked repositories</p>
      </div>
      {canManage && finance ? (
        <section className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5"><p className="text-sm text-slate-500">Income</p><p className="mt-2 text-2xl font-semibold text-slate-950">{formatUsdMinor(finance.income_minor)}</p></Card>
          <Card className="p-5"><p className="text-sm text-slate-500">Expenses</p><p className="mt-2 text-2xl font-semibold text-slate-950">{formatUsdMinor(finance.expense_minor)}</p></Card>
          <Card className="p-5"><p className="text-sm text-slate-500">Profit</p><p className={`mt-2 text-2xl font-semibold ${BigInt(finance.profit_minor) >= 0n ? "text-emerald-700" : "text-rose-700"}`}>{formatUsdMinor(finance.profit_minor)}</p></Card>
        </section>
      ) : null}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
        <Card className="p-5 sm:p-6">
          <div className="mb-4"><h2 className="text-base font-semibold text-slate-900">Engineering activity</h2><p className="mt-1 text-sm text-slate-500">Recent commits from linked public GitHub repositories.</p></div>
          {!githubActivity.length ? <p className="text-sm text-slate-500">No repositories linked to this project.</p> : (
            <div className="space-y-5">
              {githubActivity.map((repo) => <section key={repo.repository}>
                <h3 className="mb-2 text-sm font-semibold text-slate-800">{repo.repository}</h3>
                {repo.error ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{repo.error}</p> : (
                  <ul className="divide-y divide-slate-100">{repo.commits.map((commit) => <li key={commit.sha} className="py-3">
                    <a href={commit.html_url} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-medium text-slate-800 hover:text-indigo-700">{commit.commit.message.split("\n")[0]}</a>
                    <p className="mt-1 text-xs text-slate-500">{commit.author?.login ?? commit.commit.author?.name ?? "Contributor"} · {commit.commit.author?.date ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(commit.commit.author.date)) : "Date unavailable"}</p>
                  </li>)}</ul>
                )}
              </section>)}
            </div>
          )}
        </Card>
        <div className="space-y-5">
          <Card className="p-5"><h2 className="text-sm font-semibold text-slate-900">Project details</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{access.project.description || "No project description yet."}</p>{canManage ? <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500">Budget: {formatUsdMinor(access.project.budget_minor)}</p> : null}</Card>
          {canEdit ? <Card className="p-5"><h2 className="mb-4 text-sm font-semibold text-slate-900">Project settings</h2><ProjectForm clients={clientsResult.data ?? []} members={memberOptions} initial={{
            id: access.project.id,
            name: access.project.name,
            client_id: access.project.client_id,
            budget_minor: access.project.budget_minor,
            status: access.project.status,
            description: access.project.description,
            linked_repo_names: access.project.linked_repo_names,
            assigned_user_ids: (assignmentsResult.data ?? []).map((assignment) => assignment.user_id),
          }} /></Card> : null}
        </div>
      </div>
    </div>
  );
}
