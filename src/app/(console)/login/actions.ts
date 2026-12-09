"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStaff, ROLE_HOME } from "@/lib/db/staff";
import { DEMO_ACCOUNTS, isDemoMode } from "@/lib/demo-accounts";

export type LoginState = { error: string | null };

const credentials = z.object({
  email: z.email("Ingresá un email válido."),
  password: z.string().min(1, "Ingresá la contraseña."),
  next: z.string().optional(),
});
const demo = z.object({ role: z.enum(["admin", "waiter", "kitchen"]), next: z.string().optional() });

const safeNext = (next?: string) => (next && next.startsWith("/") && !next.startsWith("//") ? next : null);

async function signInAndRedirect(email: string, password: string, next?: string): Promise<LoginState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email o contraseña incorrectos." };

  const staff = await getStaff();
  if (!staff) {
    await supabase.auth.signOut();
    return { error: "Esta cuenta no tiene un perfil de personal asignado." };
  }
  redirect(safeNext(next) ?? ROLE_HOME[staff.role]);
}

export async function signIn(_: LoginState, form: FormData): Promise<LoginState> {
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  return signInAndRedirect(parsed.data.email, parsed.data.password, parsed.data.next);
}

export async function demoSignIn(_: LoginState, form: FormData): Promise<LoginState> {
  if (!isDemoMode()) return { error: "El acceso rápido solo está disponible en modo demo." };
  const password = process.env.DEMO_STAFF_PASSWORD;
  const parsed = demo.safeParse(Object.fromEntries(form));
  if (!parsed.success || !password) return { error: "Acceso demo no configurado. Corré npm run seed:staff." };
  return signInAndRedirect(DEMO_ACCOUNTS[parsed.data.role], password, parsed.data.next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
