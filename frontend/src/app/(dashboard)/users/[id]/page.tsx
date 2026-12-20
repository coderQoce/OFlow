import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { MemberActions } from "@/features/users/member-actions";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { canManageMember } from "@/lib/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) notFound();

  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  if (!organization) notFound();
  if (organization.role !== "super_admin" && organization.role !== "admin") {
    return <FormError message="You do not have permission to manage organization members." />;
  }

  const supabase = await createServerSupabaseClient();
  const { data: member, error: memberError } = await supabase
    .from("organization_members")
    .select("user_id, role, status, created_at, joined_at")
    .eq("organization_id", organization.id)
    .eq("user_id", id)
    .maybeSingle();
  if (memberError) throw new Error(`Could not load member details: ${memberError.message}`);
  if (!member) notFound();

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("user_id, email, full_name")
    .eq("user_id", id)
    .maybeSingle();
  if (profileError) throw new Error(`Could not load member profile: ${profileError.message}`);

  if (!canManageMember(organization.role, member.role, user.id, member.user_id) && user.id !== member.user_id) {
    return <FormError message="You do not have permission to manage this member." />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/users" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">← Back to users</Link>
        <p className="mt-5 text-sm font-medium text-indigo-600">Member profile</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{profile?.full_name || "Invited member"}</h1>
        <p className="mt-1 text-sm text-slate-500">{profile?.email ?? "Email unavailable"}</p>
      </div>
      <Card className="p-5 sm:p-7">
        <div className="mb-6 grid gap-4 border-b border-slate-100 pb-5 sm:grid-cols-3">
          <div><p className="text-xs text-slate-500">Role</p><p className="mt-1 text-sm font-medium capitalize text-slate-800">{member.role.replace("_", " ")}</p></div>
          <div><p className="text-xs text-slate-500">Status</p><p className="mt-1 text-sm font-medium capitalize text-slate-800">{member.status}</p></div>
          <div><p className="text-xs text-slate-500">Member since</p><p className="mt-1 text-sm font-medium text-slate-800">{member.joined_at ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(member.joined_at)) : "Invitation pending"}</p></div>
        </div>
        <MemberActions
          userId={member.user_id}
          actorUserId={user.id}
          actorRole={organization.role}
          targetRole={member.role}
          targetStatus={member.status}
          fullName={profile?.full_name ?? ""}
        />
      </Card>
    </div>
  );
}
