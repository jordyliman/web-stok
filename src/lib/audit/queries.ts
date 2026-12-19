import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AuditEntry } from "@/lib/types";

export async function listAuditEntries(args: {
  entity?: AuditEntry["entity"] | null;
  entityId?: string | null;
  beforeId?: number | null;
  limit?: number;
}): Promise<AuditEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("audit_entries", {
    p_entity: args.entity ?? null,
    p_entity_id: args.entityId ?? null,
    p_before_id: args.beforeId ?? null,
    p_limit: args.limit ?? 100,
  });
  if (error) throw new Error(`Gagal membaca riwayat: ${error.message}`);
  return ((data ?? []) as AuditEntry[]).map((e) => ({ ...e, id: Number(e.id) }));
}
