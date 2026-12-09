import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

export const SESSION_COOKIE = "table_session";
export const MAX_PIN_ATTEMPTS = 10;
const TWELVE_HOURS = 60 * 60 * 12;

export type OpenSession = { id: string; tableId: string; tableCode: string };

/** Sesión abierta asociada a la cookie HttpOnly del comensal, o null. */
export async function getCookieSession(): Promise<OpenSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[0-9a-f]{48}$/.test(token)) return null;

  const { data } = await createAdminClient()
    .from("table_sessions")
    .select("id, table_id, tables!table_sessions_table_id_fkey(code)")
    .eq("session_token", token)
    .eq("status", "open")
    .maybeSingle()
    .throwOnError();

  return data ? { id: data.id, tableId: data.table_id, tableCode: data.tables.code } : null;
}

/** `secure` según el protocolo real: en una demo por LAN (http://192.168…) un cookie Secure se descarta. */
export async function setSessionCookie(token: string, secure: boolean) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: TWELVE_HOURS,
  });
}
