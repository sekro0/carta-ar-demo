import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type StaffRole = "admin" | "waiter" | "kitchen";
export type Staff = Pick<Tables<"staff_profiles">, "id" | "display_name"> & { role: StaffRole; email: string };

export const ROLE_HOME: Record<StaffRole, string> = { admin: "/staff", waiter: "/staff", kitchen: "/kds" };

/** Usuario de Supabase Auth con perfil de personal, o null. Verifica el JWT contra Auth (getUser). */
export async function getStaff(): Promise<Staff | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("staff_profiles")
    .select("id, display_name, role")
    .eq("id", user.id)
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  return { ...data, role: data.role as StaffRole, email: user.email ?? "" };
}

/** Para páginas de consola: redirige a /login sin sesión; devuelve "forbidden" si el rol no alcanza. */
export async function requireStaff(roles: StaffRole[], path: string): Promise<Staff | "forbidden"> {
  const staff = await getStaff();
  if (!staff) redirect(`/login?next=${encodeURIComponent(path)}`);
  return roles.includes(staff.role) ? staff : "forbidden";
}
