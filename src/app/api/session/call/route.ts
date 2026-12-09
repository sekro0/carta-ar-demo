import { NextResponse, type NextRequest } from "next/server";
import { getCookieSession } from "@/lib/db/session";
import { listCalls, requestCall } from "@/lib/db/calls";
import { callSchema } from "@/lib/validators/session";
import { fail, forbiddenSession } from "@/lib/http";

export async function GET() {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  return NextResponse.json({ calls: await listCalls(session.id) });
}

export async function POST(request: NextRequest) {
  const session = await getCookieSession();
  if (!session) return forbiddenSession();
  const parsed = callSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid_payload", "Tipo de llamado inválido.");

  const result = await requestCall(session.id, parsed.data.type);
  if (!result) return forbiddenSession();
  // 200 = se devuelve el llamado ya existente (anti-spam), 201 = llamado nuevo
  return NextResponse.json(result, { status: result.created ? 201 : 200 });
}
