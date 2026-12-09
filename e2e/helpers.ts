import { expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

process.loadEnvFile(".env.local");

export const admin = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
);

export const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

export async function tableByCode(code: string) {
  const { data } = await admin.from("tables").select("id, active_session_id").eq("code", code).single().throwOnError();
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
  await expect(page.getByRole("button", { name: /Pedido de la mesa/ })).toBeEnabled();
  return page;
}

export async function addDish(page: Page, name: string, notes?: string) {
  await page.getByRole("button", { name: new RegExp(name) }).first().click();
  if (notes) await page.getByLabel("Notas para la cocina").fill(notes);
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/session/cart") && r.request().method() === "POST");
  await page.getByRole("button", { name: /Agregar al pedido/ }).click();
  expect((await saved).status()).toBe(201);
}
