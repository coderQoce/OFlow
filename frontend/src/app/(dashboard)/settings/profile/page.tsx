import { Card } from "@/components/ui/card";
import { SettingsNav } from "@/components/layout/settings-nav";
import { ProfileSettingsForm } from "@/features/settings/settings-forms";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function ProfileSettingsPage() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);
  const supabase = await createServerSupabaseClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new Error(`Could not load your profile: ${error.message}`);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-medium text-indigo-600">Preferences</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Settings</h1>
      </div>
      <SettingsNav canManageBusiness={organization?.role === "super_admin"} />
      <Card className="p-5 sm:p-7">
        <div className="mb-6">
          <h2 className="text-base font-semibold text-slate-900">Profile</h2>
          <p className="mt-1 text-sm text-slate-500">Update how you appear to your team.</p>
        </div>
        {organization?.role === "super_admin" ? (
          <ProfileSettingsForm fullName={profile?.full_name ?? user.user_metadata.full_name ?? ""} avatarUrl={profile?.avatar_url ?? ""} />
        ) : (
          <p className="text-sm text-slate-500">Profile details can only be edited by a super admin.</p>
        )}
      </Card>
    </div>
  );
}
