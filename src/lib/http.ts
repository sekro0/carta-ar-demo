import { NextResponse } from "next/server";

export function fail(status: number, code: string, message: string) {
  return NextResponse.json({ error: code, message }, { status });
}

export const forbiddenSession = () =>
  fail(403, "session_closed", "La mesa no está abierta para pedir desde este dispositivo.");
