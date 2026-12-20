import Link from "next/link";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const activityQuerySchema = z.object({
  q: z.string().trim().max(80).regex(/^[a-zA-Z0-9 _-]*$/).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const parsed = activityQuerySchema.safeParse({
    q: params.q ?? "",
    page: params.page ?? "1",
  });
  if (!parsed.success) {
    return <p role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Invalid activity filters.</p>;
  }

  const { q, page } = parsed.data;
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) return null;

  const pageSize = 25;
  const supabase = await createServerSupabaseClient();
  let query = supabase
    .from("activity_logs")
    .select("id, actor_id, action, entity_type, entity_id, metadata, created_at", { count: "exact" })
    .eq("organization_id", organization.id)
    .order("created_at", { ascending: false });
  if (q) query = query.ilike("action", `%${q}%`);

  const { data: logs, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error(`Could not load activity logs: ${error.message}`);

  const actorIds = [...new Set((logs ?? []).map((log) => log.actor_id).filter((actorId): actorId is string => Boolean(actorId)))];
  const { data: profiles, error: profilesError } = actorIds.length
    ? await supabase.from("profiles").select("user_id, full_name, email").in("user_id", actorIds)
    : { data: [], error: null };
  if (profilesError) throw new Error(`Could not load activity authors: ${profilesError.message}`);

  const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Workspace history</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Activity</h1>
          <p className="mt-1 text-sm text-slate-500">A record of changes visible to your role.</p>
        </div>
        <form method="get" className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="Filter action" aria-label="Filter by action" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500" />
          <button type="submit" className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700">Filter</button>
        </form>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <p className="text-sm font-semibold text-slate-900">Activity log</p>
          <p className="mt-1 text-xs text-slate-500">{count ?? 0} matching events</p>
        </div>
        {!logs?.length ? (
          <EmptyState
            title={q ? "No matching activity" : "No activity yet"}
            description={q ? "Try another action name." : "Changes in your workspace will be listed here."}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {logs.map((log) => {
              const profile = log.actor_id ? profileById.get(log.actor_id) : undefined;
              return (
                <li key={log.id} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                    {(profile?.full_name || profile?.email || "S").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">{log.action.replaceAll("_", " ")}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {profile?.full_name || profile?.email || "System"} · <span className="capitalize">{log.entity_type.replaceAll("_", " ")}</span>
                    </p>
                  </div>
                  <time dateTime={log.created_at} className="shrink-0 text-xs text-slate-400">
                    {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(log.created_at))}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
        {totalPages > 1 ? (
          <nav aria-label="Activity pagination" className="flex items-center justify-between border-t border-slate-100 px-5 py-4 sm:px-6">
            <p className="text-xs text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              {page > 1 ? <Link href={`/activity?${new URLSearchParams({ q, page: String(page - 1) })}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700">Previous</Link> : null}
              {page < totalPages ? <Link href={`/activity?${new URLSearchParams({ q, page: String(page + 1) })}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700">Next</Link> : null}
            </div>
          </nav>
        ) : null}
      </Card>
    </div>
  );
}
