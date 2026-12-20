import Link from "next/link";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FormError } from "@/components/ui/form-error";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { InviteMemberForm } from "@/features/users/invite-member-form";

const querySchema = z.object({
  q: z.string().trim().max(100).default(""),
  role: z.enum(["all", "super_admin", "admin", "staff", "user"]).default("all"),
  status: z.enum(["all", "active", "invited", "deactivated"]).default("all"),
  sort: z.enum(["name", "email", "role", "status", "joined"]).default("joined"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

type UserSearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function UsersPage({ searchParams }: { searchParams: UserSearchParams }) {
  const rawParams = await searchParams;
  const parsed = querySchema.safeParse({
    q: typeof rawParams.q === "string" ? rawParams.q : "",
    role: typeof rawParams.role === "string" ? rawParams.role : "all",
    status: typeof rawParams.status === "string" ? rawParams.status : "all",
    sort: typeof rawParams.sort === "string" ? rawParams.sort : "joined",
    direction: typeof rawParams.direction === "string" ? rawParams.direction : "desc",
    page: typeof rawParams.page === "string" ? rawParams.page : "1",
  });
  if (!parsed.success) {
    return <FormError message="Invalid user filter values. Update the filters and try again." />;
  }
  const filters = parsed.data;
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) return null;
  if (organization.role !== "super_admin" && organization.role !== "admin") {
    return <FormError message="You do not have permission to view organization members." />;
  }

  const supabase = await createServerSupabaseClient();
  const { data: memberships, error: membershipsError } = await supabase
    .from("organization_members")
    .select("user_id, role, status, created_at, joined_at")
    .eq("organization_id", organization.id);
  if (membershipsError) throw new Error(`Could not load organization members: ${membershipsError.message}`);

  const userIds = (memberships ?? []).map((member) => member.user_id);
  const { data: profiles, error: profilesError } = userIds.length
    ? await supabase.from("profiles").select("user_id, email, full_name").in("user_id", userIds)
    : { data: [], error: null };
  if (profilesError) throw new Error(`Could not load member profiles: ${profilesError.message}`);

  const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  const search = filters.q.toLocaleLowerCase();
  const matchingMembers = (memberships ?? [])
    .map((member) => ({ ...member, profile: profileById.get(member.user_id) }))
    .filter((member) => filters.role === "all" || member.role === filters.role)
    .filter((member) => filters.status === "all" || member.status === filters.status)
    .filter((member) => {
      if (!search) return true;
      return `${member.profile?.full_name ?? ""} ${member.profile?.email ?? ""}`.toLocaleLowerCase().includes(search);
    });

  matchingMembers.sort((left, right) => {
    const values: Record<typeof filters.sort, (member: (typeof matchingMembers)[number]) => string> = {
      name: (member) => member.profile?.full_name ?? "",
      email: (member) => member.profile?.email ?? "",
      role: (member) => member.role,
      status: (member) => member.status,
      joined: (member) => member.joined_at ?? member.created_at,
    };
    const comparison = values[filters.sort](left).localeCompare(values[filters.sort](right));
    return filters.direction === "asc" ? comparison : -comparison;
  });

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(matchingMembers.length / pageSize));
  const currentPage = Math.min(filters.page, totalPages);
  const rows = matchingMembers.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const notice = rawParams.notice === "member-removed" ? "Member removed from the workspace." : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-indigo-600">Workspace administration</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Users</h1>
        <p className="mt-1 text-sm text-slate-500">Manage access and roles for {organization.name}.</p>
      </div>
      {notice ? <FormError success={notice} /> : null}

      <Card className="p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-sm font-semibold text-slate-900">Invite a team member</h2>
          <p className="mt-1 text-sm text-slate-500">They’ll receive an email with a secure link to join.</p>
        </div>
        <InviteMemberForm />
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Workspace members</h2>
            <p className="mt-1 text-xs text-slate-500">{matchingMembers.length} member{matchingMembers.length === 1 ? "" : "s"}</p>
          </div>
          <form method="get" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(190px,1fr)_140px_140px_130px_auto]">
            <input name="q" defaultValue={filters.q} placeholder="Search name or email" aria-label="Search users" className="h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500" />
            <select name="role" defaultValue={filters.role} aria-label="Filter by role" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
              <option value="all">All roles</option>
              <option value="super_admin">Super admin</option>
              <option value="admin">Admin</option>
              <option value="staff">Staff</option>
              <option value="user">User</option>
            </select>
            <select name="status" defaultValue={filters.status} aria-label="Filter by status" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="invited">Invited</option>
              <option value="deactivated">Deactivated</option>
            </select>
            <select name="sort" defaultValue={filters.sort} aria-label="Sort members" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
              <option value="joined">Recently joined</option>
              <option value="name">Name</option>
              <option value="email">Email</option>
              <option value="role">Role</option>
              <option value="status">Status</option>
            </select>
            <select name="direction" defaultValue={filters.direction} aria-label="Sort direction" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
            <button type="submit" className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700">Apply</button>
          </form>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title={matchingMembers.length === 0 ? "No members found" : "No users on this page"}
            description={filters.q || filters.role !== "all" || filters.status !== "all" ? "Try changing the search or filters." : "Invite your team to start collaborating in OFlow."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-175 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th scope="col" className="px-6 py-3">Member</th>
                  <th scope="col" className="px-6 py-3">Role</th>
                  <th scope="col" className="px-6 py-3">Status</th>
                  <th scope="col" className="px-6 py-3">Joined</th>
                  <th scope="col" className="px-6 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((member) => (
                  <tr key={member.user_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{member.profile?.full_name || "Invited member"}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{member.profile?.email ?? "Email unavailable"}</p>
                    </td>
                    <td className="px-6 py-4 capitalize text-slate-600">{member.role.replace("_", " ")}</td>
                    <td className="px-6 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        member.status === "active" ? "bg-emerald-50 text-emerald-700" :
                        member.status === "invited" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
                      }`}>{member.status}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-500">{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(member.joined_at ?? member.created_at))}</td>
                    <td className="px-6 py-4 text-right">
                      <Link href={`/users/${member.user_id}`} className="font-medium text-indigo-600 hover:text-indigo-700">Manage</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {matchingMembers.length > pageSize ? (
          <nav aria-label="User pagination" className="flex items-center justify-between border-t border-slate-100 px-5 py-4 sm:px-6">
            <p className="text-xs text-slate-500">Page {currentPage} of {totalPages}</p>
            <div className="flex gap-2">
              {currentPage > 1 ? <Link href={`/users?${new URLSearchParams({ q: filters.q, role: filters.role, status: filters.status, sort: filters.sort, direction: filters.direction, page: String(currentPage - 1) })}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700">Previous</Link> : null}
              {currentPage < totalPages ? <Link href={`/users?${new URLSearchParams({ q: filters.q, role: filters.role, status: filters.status, sort: filters.sort, direction: filters.direction, page: String(currentPage + 1) })}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700">Next</Link> : null}
            </div>
          </nav>
        ) : null}
      </Card>
    </div>
  );
}
