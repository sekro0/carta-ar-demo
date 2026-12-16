import { expect, test } from "@playwright/test";
import { addDish, admin, joinedPage, mobile, resetTable, tableByCode, directModeSuite } from "./helpers";

directModeSuite();

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "mobile", "flujo de sesión: solo mobile"));
test.beforeAll(() => resetTable("M01"));
test.afterAll(() => resetTable("M01"));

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
  const cart = b.locator("[data-slot=drawer-content]").filter({ hasText: "Mi mesa" });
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
