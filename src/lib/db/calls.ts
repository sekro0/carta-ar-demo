import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CallType } from "@/lib/validators/session";
import type { Tables } from "@/types/database";

export type ServiceCall = Pick<
  Tables<"service_calls">,
  "id" | "call_type" | "status" | "created_at" | "acknowledged_at" | "resolved_at"
>;

export async function listCalls(sessionId: string): Promise<ServiceCall[]> {
  const { data } = await createAdminClient()
    .from("service_calls")
    .select("id, call_type, status, created_at, acknowledged_at, resolved_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(20)
    .throwOnError();
  return data;
}

/** null = la sesión se cerró entre la validación de la cookie y el llamado. */
export async function requestCall(sessionId: string, type: CallType) {
  const { data, error } = await createAdminClient().rpc("request_service_call", {
    p_session_id: sessionId,
    p_call_type: type,
  });
  if (error) {
    if (error.message === "session_closed") return null;
    throw error;
  }
  const { created, ...call } = data[0];
  return { call, created };
}
