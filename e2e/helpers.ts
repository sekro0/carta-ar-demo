import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

process.loadEnvFile(".env.local");

export const admin = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
);

export async function setServiceMode(mode: "assisted" | "direct") {
  await admin.from("venue_settings").update({ service_mode: mode }).neq("id", "00000000-0000-0000-0000-000000000000").throwOnError();
}

/** El archivo corre en Pedido directo y deja la base en el default (Salón asistido) al terminar. */
export function directModeSuite() {
  test.beforeAll(() => setServiceMode("direct"));
  test.afterAll(() => setServiceMode("assisted"));
}

export const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

export async function tableByCode(code: string) {
  const { data } = await admin.from("tables").select("id, active_session_id, pos_x, pos_y").eq("code", code).single().throwOnError();
  return data;
}

/** Vacía carrito, comandas y llamados de la sesión activa de la mesa (datos de prueba). */
export async function resetTable(code: string) {
  const t = await tableByCode(code);
  if (!t.active_session_id) return;
  await admin.from("cart_items").delete().eq("session_id", t.active_session_id).throwOnError();
  await admin.from("orders").delete().eq("session_id", t.active_session_id).throwOnError();
  await admin.from("service_calls").delete().eq("session_id", t.active_session_id).throwOnError();
}

export async function joinedPage(browser: Browser, code: string): Promise<Page> {
  const page = await (await browser.newContext(mobile)).newPage();
  await page.goto(`/m/${code}`);
  await expect(page.getByRole("button", { name: /Pedido de la mesa|Mi selección/ })).toBeEnabled();
  return page;
}

export async function addDish(page: Page, name: string, notes?: string) {
  await page.getByRole("button", { name: new RegExp(name) }).first().click();
  if (notes) await page.getByLabel("Notas para la cocina").fill(notes);
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/session/cart") && r.request().method() === "POST");
  await page.getByRole("button", { name: /Agregar al pedido|Agregar a mi selección/ }).click();
  expect((await saved).status()).toBe(201);
}

export const desktop = { viewport: { width: 1280, height: 800 } };

/** Login de consola con el acceso demo de un clic, partiendo de la ruta protegida. */
export async function staffLogin(browser: Browser, path: string, role: "Salón" | "Cocina" | "Administración"): Promise<Page> {
  const page = await (await browser.newContext(desktop)).newPage();
  await page.goto(path);
  await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
  await page.getByRole("button", { name: `Entrar como ${role}` }).click();
  // La server action va a Supabase Auth (sign-in + perfil) y renderiza la consola: margen para latencia real.
  await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 15_000 });
  return page;
}
