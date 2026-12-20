import { Suspense } from "react";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { EmptyState } from "@/components/ui/empty-state";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getCurrentOrganization } from "@/lib/organizations/current-organization";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-950">Connect your Supabase project</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Add your Supabase project URL and anon key to <code>.env.local</code>, then restart the app to load your secure workspace.
          </p>
        </div>
      </main>
    );
  }

  return (
    <Suspense fallback={<DashboardLayoutFallback />}>
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  );
}

async function AuthenticatedDashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireCurrentUser();
  const organization = await getCurrentOrganization(user);

  if (!organization) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white">
          <EmptyState
            title="No active workspace"
            description="Your account is not a member of an active OFlow organization. Ask an organization administrator to invite you."
          />
        </div>
      </main>
    );
  }

  const supabase = await createServerSupabaseClient();
  const [notificationsResult, unreadResult] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, title, body, href, read_at, created_at")
      .eq("organization_id", organization.id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization.id)
      .eq("user_id", user.id)
      .is("read_at", null),
  ]);
  if (notificationsResult.error) throw new Error(`Could not load notifications: ${notificationsResult.error.message}`);
  if (unreadResult.error) throw new Error(`Could not load unread notification count: ${unreadResult.error.message}`);

  return (
    <DashboardShell
      organization={{ name: organization.name, role: organization.role }}
      user={{ name: user.user_metadata.full_name ?? "", email: user.email ?? "" }}
      notifications={notificationsResult.data ?? []}
      unreadCount={unreadResult.count ?? 0}
    >
      {children}
    </DashboardShell>
  );
}

function DashboardLayoutFallback() {
  return (
    <div className="min-h-screen bg-slate-50 md:flex" aria-busy="true">
      <div className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:block" aria-hidden="true" />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-7">
        <div className="mx-auto max-w-360 space-y-6">
          <div className="h-12 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </main>
      <p className="sr-only">Loading your workspace</p>
    </div>
  );
}
