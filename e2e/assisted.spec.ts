import { expect, test, type Page } from "@playwright/test";
import { addDish, admin, joinedPage, resetTable, setServiceMode, staffLogin, tableByCode } from "./helpers";

const drawer = (page: Page, title: string) => page.locator("[data-slot=drawer-content]").filter({ hasText: title });

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "salón asistido: corre una vez"));
test.beforeAll(async () => {
  await setServiceMode("assisted");
  await resetTable("M01");
});
test.afterAll(async () => {
  await setServiceMode("assisted");
  await resetTable("M01");
});

test("salón asistido: Mi selección, sin comandas directas y 'Listos para pedir' hasta Mozo en camino", async ({ browser }) => {
  const { active_session_id: sessionId } = await tableByCode("M01");
  const diner = await joinedPage(browser, "M01");
  await expect(diner.getByRole("button", { name: /Pedido de la mesa/ })).toHaveCount(0);

  await addDish(diner, "Bife de chorizo", "uno jugoso");
  await expect(diner.getByTestId("cart-count")).toHaveText("1");

  // Mi selección: lista colaborativa sin pestaña de enviados ni envío a cocina
  await diner.getByRole("button", { name: /Mi selección/ }).click();
  const selection = drawer(diner, "Mi selección");
  await expect(selection).toContainText("Mostrale esta lista al mozo o llamalo cuando estén listos");
  await expect(selection).toContainText("uno jugoso");
  await expect(selection.getByRole("button", { name: "Llamar al mozo para pedir" })).toBeVisible();
  await expect(selection.getByRole("button", { name: "Enviar pedido a cocina" })).toHaveCount(0);
  await expect(selection.getByRole("tab", { name: /Enviados/ })).toHaveCount(0);

  // Blindaje: ni la API ni la RPC crean comandas en modo asistido
  const direct = await diner.request.post("/api/session/order", { data: {} });
  expect(direct.status()).toBe(403);
  expect((await direct.json()).error).toBe("direct_ordering_disabled");
  const { count: orders } = await admin.from("orders").select("id", { count: "exact", head: true }).eq("session_id", sessionId!).throwOnError();
  expect(orders).toBe(0);
  await diner.keyboard.press("Escape");
  await expect(selection).toHaveCount(0);

  // Hoja de llamado: "Listos para pedir" primero, con el conteo de la selección
  await diner.getByRole("button", { name: "Llamar al mozo" }).click();
  const sheet = drawer(diner, "Elegí qué necesitás");
  const first = sheet.getByRole("listitem").first();
  await expect(first).toContainText("Listos para pedir");
  await expect(first).toContainText("1 ítem en tu selección");
  await diner.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  const staff = await staffLogin(browser, "/staff", "Salón");
  await expect(staff.getByRole("heading", { name: /Llamados activos/ })).toBeVisible();
  await expect(staff.getByRole("heading", { name: /Listos para retirar/ })).toHaveCount(0);

  // Llamar desde el drawer: cierra y muestra el estado en vivo
  await diner.getByRole("button", { name: /Mi selección/ }).click();
  const called = diner.waitForResponse((r) => r.url().endsWith("/api/session/call") && r.request().method() === "POST");
  await selection.getByRole("button", { name: "Llamar al mozo para pedir" }).click();
  expect((await called).status()).toBe(201);
  await expect(selection).toHaveCount(0);
  await expect(diner.getByTestId("call-strip")).toContainText("Avisamos al mozo · Listos para pedir");

  // /staff: llamado prioritario con la pre-selección de la mesa
  const card = staff.locator("[data-testid=call-card][data-type=ready_to_order][data-table=M01]");
  await expect(card).toBeVisible({ timeout: 5_000 });
  await expect(card).toContainText("Listos para pedir");
  const pre = card.getByTestId("preselection");
  await expect(pre).toContainText("Pre-selección: 1 ítem");
  await pre.getByText("Ver selección").click();
  await expect(pre).toContainText("Bife de chorizo");
  await expect(pre).toContainText("uno jugoso");

  await card.getByRole("button", { name: "Voy" }).click();
  await expect(diner.getByTestId("call-strip")).toContainText("Mozo en camino", { timeout: 5_000 });
  const { data: calls } = await admin.from("service_calls").select("call_type, status").eq("session_id", sessionId!).throwOnError();
  expect(calls).toEqual([{ call_type: "ready_to_order", status: "acknowledged" }]);

  // /kds y hub avisan el modo
  const kitchen = await staffLogin(browser, "/kds", "Cocina");
  await expect(kitchen.getByTestId("kds-assisted")).toContainText("Modo Salón Asistido activo");
  const hub = await (await browser.newContext()).newPage();
  await hub.goto("/");
  await expect(hub.getByTestId("hub-mode")).toHaveText("Salón asistido");
  await expect(hub.getByText("Disponible en modo Pedido directo")).toBeVisible();
});

test("switch en vivo desde /admin: Pedido directo habilita comandas y /kds sin recargar", async ({ browser }) => {
  await resetTable("M01");
  const diner = await joinedPage(browser, "M01");
  await expect(diner.getByRole("button", { name: /Mi selección/ })).toBeVisible();
  const kitchen = await staffLogin(browser, "/kds", "Cocina");
  await expect(kitchen.getByTestId("kds-assisted")).toBeVisible();
  const hub = await (await browser.newContext()).newPage();
  await hub.goto("/");
  await expect(hub.getByTestId("hub-mode")).toHaveText("Salón asistido");

  const page = await staffLogin(browser, "/admin", "Administración");
  await page.getByRole("tab", { name: "Identidad y demo" }).click();
  await page.getByRole("radio", { name: /Pedido directo/ }).check();
  await page.getByRole("button", { name: "Publicar en la carta" }).click();
  await expect(page.getByRole("status")).toHaveText("Identidad publicada en la carta");

  // Realtime: cada pantalla cambia sola
  await expect(diner.getByRole("button", { name: /Pedido de la mesa/ })).toBeVisible({ timeout: 5_000 });
  await expect(kitchen.getByTestId("kds-assisted")).toHaveCount(0, { timeout: 5_000 });
  await expect(hub.getByTestId("hub-mode")).toHaveText("Pedido directo", { timeout: 5_000 });

  await addDish(diner, "Agua mineral");
  await diner.getByRole("button", { name: /Pedido de la mesa/ }).click();
  const table = drawer(diner, "Mi mesa");
  await table.getByRole("button", { name: "Enviar pedido a cocina" }).click();
  const sent = diner.waitForResponse((r) => r.url().endsWith("/api/session/order") && r.request().method() === "POST");
  await table.getByRole("button", { name: /Confirmar envío · 1 ítem/ }).click();
  expect((await sent).status()).toBe(201);
  await expect(kitchen.getByTestId("kds-order").filter({ hasText: "Mesa 01" })).toBeVisible({ timeout: 5_000 });

  // Volver a Salón asistido desde /admin
  await page.getByRole("radio", { name: /Salón asistido/ }).check();
  await page.getByRole("button", { name: "Publicar en la carta" }).click();
  // Con el drawer abierto, pasa de "Mi mesa" a "Mi selección" en vivo
  await expect(diner.getByRole("dialog", { name: "Mi selección" })).toBeVisible({ timeout: 5_000 });
  const { data: venue } = await admin.from("venue_settings").select("service_mode").limit(1).single().throwOnError();
  expect(venue.service_mode).toBe("assisted");
});
