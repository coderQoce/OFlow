import type { Json } from "@/types/database";
import type { createServerSupabaseClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

export async function writeActivityLog(
  supabase: SupabaseServerClient,
  input: {
    organizationId: string;
    actorId: string;
    action: string;
    entityType: string;
    entityId?: string;
    metadata?: Json;
  },
) {
  const { error } = await supabase.from("activity_logs").insert({
    organization_id: input.organizationId,
    actor_id: input.actorId,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId,
    metadata: input.metadata ?? {},
  });

  if (error) {
    throw new Error(`The change was made, but its audit log could not be saved: ${error.message}`);
  }
}
