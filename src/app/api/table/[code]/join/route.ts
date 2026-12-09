import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCookieSession, setSessionCookie } from "@/lib/db/session";
import { joinSchema } from "@/lib/validators/session";
import { fail } from "@/lib/http";

export async function POST(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const parsed = joinSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return fail(400, "invalid_payload", parsed.error.issues[0]?.message ?? "Datos inválidos");

  const db = createAdminClient();
  const [{ data: table }, { data: venue }] = await Promise.all([
    db.from("tables").select("active_session_id").eq("code", code.toUpperCase()).maybeSingle().throwOnError(),
    db.from("venue_settings").select("require_table_pin").limit(1).single().throwOnError(),
  ]);

  if (!table) return fail(404, "table_not_found", "La mesa no existe.");
  const sessionId = table.active_session_id;
  if (!sessionId) return fail(403, "table_closed", "Solicitá la apertura de la mesa al personal para pedir desde acá.");

  const current = await getCookieSession();
  if (current?.id === sessionId) return NextResponse.json({ sessionId });

  if (venue.require_table_pin) {
    const pin = parsed.data.pin;
    if (!pin) return fail(401, "pin_required", "Ingresá el PIN de 4 dígitos que te da el mozo.");
    const { data: result } = await db.rpc("verify_table_pin", { p_session_id: sessionId, p_pin: pin }).throwOnError();
    if (result === "locked") return fail(429, "pin_locked", "Demasiados intentos. Pedile al mozo que reabra la mesa.");
    if (result === "closed") return fail(403, "table_closed", "La mesa se cerró.");
    if (result !== "ok") return fail(401, "pin_invalid", "El PIN no coincide.");
  }

  const { data: session } = await db
    .from("table_sessions")
    .select("session_token")
    .eq("id", sessionId)
    .eq("status", "open")
    .maybeSingle()
    .throwOnError();
  if (!session) return fail(403, "table_closed", "La mesa se cerró.");

  await setSessionCookie(session.session_token, request.nextUrl.protocol === "https:");
  return NextResponse.json({ sessionId });
}
