// Crea/actualiza las cuentas de personal de demo en Supabase Auth + staff_profiles. Idempotente.
// La contraseña sale de DEMO_STAFF_PASSWORD (.env.local) y nunca se escribe en el repo.
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const password = process.env.DEMO_STAFF_PASSWORD;
if (!password || password.length < 12) throw new Error("Definí DEMO_STAFF_PASSWORD (>= 12 caracteres) en .env.local");

export const STAFF = [
  { email: "admin@carta-demo.test", display_name: "Administración", role: "admin" },
  { email: "mozo@carta-demo.test", display_name: "Salón", role: "waiter" },
  { email: "cocina@carta-demo.test", display_name: "Cocina", role: "kitchen" },
];

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: list, error: listError } = await db.auth.admin.listUsers({ perPage: 1000 });
if (listError) throw listError;

for (const s of STAFF) {
  const existing = list.users.find((u) => u.email === s.email);
  const { data, error } = existing
    ? await db.auth.admin.updateUserById(existing.id, { password, email_confirm: true })
    : await db.auth.admin.createUser({ email: s.email, password, email_confirm: true });
  if (error) throw error;
  const { error: profileError } = await db
    .from("staff_profiles")
    .upsert({ id: data.user.id, display_name: s.display_name, role: s.role });
  if (profileError) throw profileError;
  console.log(`${existing ? "actualizado" : "creado"}  ${s.role.padEnd(7)} ${s.email}`);
}
