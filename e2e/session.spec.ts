import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

process.loadEnvFile(".env.local");
const admin = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function tableByCode(code: string) {
  const { data } = await admin.from("tables").select("id, active_session_id").eq("code", code).single().throwOnError();
  return data;
}

async function clearCart(code: string) {
  const t = await tableByCode(code);
  if (t.active_session_id) await admin.from("cart_items").delete().eq("session_id", t.active_session_id).throwOnError();
}

async function joinedPage(browser: Browser, code: string): Promise<Page> {
  const page = await (await browser.newContext(mobile)).newPage();
  await page.goto(`/m/${code}`);
  await expect(page.getByRole("button", { name: /Pedido de la mesa/ })).toBeEnabled();
  return page;
}

async function addDish(page: Page, name: string, notes?: string) {
  await page.getByRole("button", { name: new RegExp(name) }).first().click();
  if (notes) await page.getByLabel("Notas para la cocina").fill(notes);
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/session/cart") && r.request().method() === "POST");
  await page.getByRole("button", { name: /Agregar al pedido/ }).click();
  expect((await saved).status()).toBe(201);
}

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "mobile", "flujo de sesión: solo mobile"));
test.beforeAll(() => clearCart("M01"));
test.afterAll(() => clearCart("M01"));

test("carrito compartido en vivo entre dos dispositivos en M01", async ({ browser }) => {
  const a = await joinedPage(browser, "M01");
  const b = await joinedPage(browser, "M01");
  await expect(a.getByTestId("cart-count")).toHaveText("0");
  await expect(b.getByTestId("cart-count")).toHaveText("0");

  await addDish(a, "Agua mineral", "sin gas");
  await expect(a.getByTestId("cart-count")).toHaveText("1");
  await expect(b.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });

  await addDish(b, "Limonada de menta");
  await expect(a.getByTestId("cart-count")).toHaveText("2", { timeout: 2_000 });

  // B ve el ítem de A con su alias y nota, y lo puede modificar en vivo
  await b.getByRole("button", { name: /Pedido de la mesa/ }).click();
  const cart = b.locator("[data-slot=drawer-content]").filter({ hasText: "Pedido de la mesa" });
  await expect(cart.getByText("Comensal 1")).toBeVisible();
  await expect(cart.getByText("«sin gas»")).toBeVisible();
  await expect(cart.getByText(/Comensal 2 · vos/)).toBeVisible();

  await cart.locator("li", { hasText: "Agua mineral" }).getByRole("button", { name: "Sumar uno" }).click();
  await expect(a.getByTestId("cart-count")).toHaveText("3", { timeout: 2_000 });

  await cart.locator("li", { hasText: "Agua mineral" }).getByRole("button", { name: "Quitar" }).click();
  await expect(a.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });
});

test("mutar en mesa cerrada devuelve 403", async ({ request }) => {
  const join = await request.post("/api/table/M02/join", { data: {} });
  expect(join.status()).toBe(403);
  expect((await join.json()).error).toBe("table_closed");

  const dish = (await admin.from("menu_items").select("id").limit(1).single().throwOnError()).data;
  const add = await request.post("/api/session/cart", {
    data: { menuItemId: dish.id, quantity: 1, addedBy: "Intruso" },
  });
  expect(add.status()).toBe(403);
});

test("al cerrar la mesa, el dispositivo unido queda en solo lectura y recibe 403", async ({ browser }) => {
  const table = await tableByCode("M03");
  const { data: session } = await admin.from("table_sessions").insert({ table_id: table.id }).select("id").single().throwOnError();
  await admin.from("tables").update({ active_session_id: session.id }).eq("id", table.id).throwOnError();
  try {
    const page = await joinedPage(browser, "M03");
    await admin.from("table_sessions").update({ status: "closed", closed_at: new Date().toISOString() }).eq("id", session.id).throwOnError();
    await admin.from("tables").update({ active_session_id: null }).eq("id", table.id).throwOnError();

    await expect(page.getByText("Solo lectura")).toBeVisible({ timeout: 3_000 });
    const dish = (await admin.from("menu_items").select("id").limit(1).single().throwOnError()).data;
    const res = await page.request.post("/api/session/cart", { data: { menuItemId: dish.id, quantity: 1, addedBy: "X" } });
    expect(res.status()).toBe(403);
  } finally {
    await admin.from("tables").update({ active_session_id: null }).eq("id", table.id);
    await admin.from("table_sessions").delete().eq("id", session.id);
  }
});

test("con PIN obligatorio, solo se une quien ingresa el PIN correcto", async ({ browser }) => {
  const { active_session_id } = await tableByCode("M01");
  const { data: s } = await admin.from("table_sessions").select("pin_code").eq("id", active_session_id!).single().throwOnError();
  const wrong = s.pin_code === "0000" ? "1111" : "0000";
  await admin.from("venue_settings").update({ require_table_pin: true }).neq("id", "00000000-0000-0000-0000-000000000000").throwOnError();
  try {
    const page = await (await browser.newContext(mobile)).newPage();
    await page.goto("/m/M01");
    await page.getByRole("button", { name: "Ingresar PIN de la mesa" }).click();

    await page.getByLabel("PIN de 4 dígitos").fill(wrong);
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByRole("alert")).toHaveText("El PIN no coincide.");

    await page.getByLabel("PIN de 4 dígitos").fill(s.pin_code);
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByRole("button", { name: /Pedido de la mesa/ })).toBeEnabled();
  } finally {
    await admin.from("venue_settings").update({ require_table_pin: false }).neq("id", "00000000-0000-0000-0000-000000000000");
    await admin.from("table_sessions").update({ failed_pin_attempts: 0 }).eq("id", active_session_id!);
  }
});
