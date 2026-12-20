import { Card } from "@/components/ui/card";
import { SettingsNav } from "@/components/layout/settings-nav";
import { ChangePasswordForm } from "@/features/settings/settings-forms";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";

export default async function SecuritySettingsPage() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><p className="text-sm font-medium text-indigo-600">Preferences</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Settings</h1></div>
      <SettingsNav canManageBusiness={organization?.role === "super_admin"} />
      <Card className="p-5 sm:p-7">
        <div className="mb-6">
          <h2 className="text-base font-semibold text-slate-900">Password</h2>
          <p className="mt-1 text-sm text-slate-500">Verify your current password before choosing a new one.</p>
        </div>
        <ChangePasswordForm />
      </Card>
    </div>
  );
}
