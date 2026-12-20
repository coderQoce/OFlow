import { Card } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { SettingsNav } from "@/components/layout/settings-nav";
import { BusinessSettingsForm } from "@/features/settings/settings-forms";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";

export default async function BusinessSettingsPage() {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);

  if (!organization) return <FormError message="No active organization was found." />;
  if (organization.role !== "super_admin") {
    return <FormError message="Only a super admin can update business settings." />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><p className="text-sm font-medium text-indigo-600">Preferences</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Settings</h1></div>
      <SettingsNav canManageBusiness />
      <Card className="p-5 sm:p-7">
        <div className="mb-6">
          <h2 className="text-base font-semibold text-slate-900">Business settings</h2>
          <p className="mt-1 text-sm text-slate-500">Control the name and URL slug for {organization.name}.</p>
        </div>
        <BusinessSettingsForm name={organization.name} slug={organization.slug} />
      </Card>
    </div>
  );
}
