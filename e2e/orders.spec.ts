import { expect, test, type Page } from "@playwright/test";
import { addDish, admin, joinedPage, resetTable, tableByCode, directModeSuite } from "./helpers";

directModeSuite();

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "mobile", "flujo de comensal: solo mobile"));
test.beforeAll(() => resetTable("M01"));
test.afterAll(() => resetTable("M01"));

const drawer = (page: Page) => page.locator("[data-slot=drawer-content]").filter({ hasText: "Mi mesa" });

async function sessionCalls(sessionId: string, type?: string) {
  let q = admin.from("service_calls").select("id, call_type, status").eq("session_id", sessionId);
  if (type) q = q.eq("call_type", type);
  return (await q.throwOnError()).data;
}

test("enviar comanda: snapshot atómico, carrito vacío en todos los celulares y seguimiento en vivo", async ({ browser }) => {
  const { active_session_id: sessionId } = await tableByCode("M01");
  const a = await joinedPage(browser, "M01");
  const b = await joinedPage(browser, "M01");

  await addDish(a, "Bife de chorizo", "punto jugoso");
  await addDish(b, "Agua mineral");
  await expect(a.getByTestId("cart-count")).toHaveText("2", { timeout: 2_000 });

  await a.getByRole("button", { name: /Pedido de la mesa/ }).click();
  await drawer(a).getByRole("button", { name: "Enviar pedido a cocina" }).click();
  const sent = a.waitForResponse((r) => r.url().endsWith("/api/session/order") && r.request().method() === "POST");
  await drawer(a).getByRole("button", { name: /Confirmar envío · 2 ítems/ }).click();
  expect((await sent).status()).toBe(201);

  // Carrito vaciado en ambos dispositivos
  await expect(a.getByTestId("cart-count")).toHaveText("0");
  await expect(b.getByTestId("cart-count")).toHaveText("0", { timeout: 2_000 });

  // Snapshot en la base
  const { data: cart } = await admin.from("cart_items").select("id").eq("session_id", sessionId!).throwOnError();
  expect(cart).toHaveLength(0);
  const { data: orders } = await admin
    .from("orders")
    .select("id, status, total_cents, order_items(item_name_snapshot, unit_price_cents, quantity, notes)")
    .eq("session_id", sessionId!)
    .throwOnError();
  expect(orders).toHaveLength(1);
  const order = orders[0];
  const { data: menu } = await admin.from("menu_items").select("name, price_cents").in("name", ["Bife de chorizo con papas rústicas", "Agua mineral"]).throwOnError();
  expect(order.order_items.map((i) => i.item_name_snapshot).sort()).toEqual(menu.map((m) => m.name).sort());
  for (const line of order.order_items) {
    expect(line.unit_price_cents).toBe(menu.find((m) => m.name === line.item_name_snapshot)!.price_cents);
  }
  expect(order.order_items.find((i) => i.item_name_snapshot.startsWith("Bife"))!.notes).toBe("punto jugoso");
  expect(order.total_cents).toBe(menu.reduce((n, m) => n + m.price_cents, 0));

  // Seguimiento en vivo: Enviado -> En cocina -> Listo -> Entregado
  const statusA = drawer(a).getByTestId("order-status");
  await expect(statusA).toHaveText("Enviado");
  await b.getByRole("button", { name: /Pedido de la mesa/ }).click();
  const statusB = drawer(b).getByTestId("order-status");
  await expect(statusB).toHaveText("Enviado");

  for (const [status, label] of [["preparing", "En cocina"], ["ready", "Listo"], ["delivered", "Entregado"]] as const) {
    await admin.from("orders").update({ status }).eq("id", order.id).throwOnError();
    await expect(statusA).toHaveText(label, { timeout: 3_000 });
    await expect(statusB).toHaveText(label, { timeout: 3_000 });
  }

  // Enviar con el carrito vacío no crea comandas
  const empty = await a.request.post("/api/session/order", { data: {} });
  expect(empty.status()).toBe(409);
  const { count } = await admin.from("orders").select("id", { count: "exact", head: true }).eq("session_id", sessionId!);
  expect(count).toBe(1);
});

test("llamado al mozo: anti-duplicados, cooldown de 45s y estado en vivo", async ({ browser }) => {
  const { active_session_id: sessionId } = await tableByCode("M01");
  const page = await joinedPage(browser, "M01");

  await page.getByRole("button", { name: "Llamar al mozo" }).click();
  const sheet = page.locator("[data-slot=drawer-content]").filter({ hasText: "Llamar al mozo" });

  await sheet.getByRole("button", { name: /Agua o hielo/ }).click();
  await expect(page.getByTestId("call-strip")).toContainText("Agua o hielo");
  await expect(page.getByTestId("call-strip")).toContainText("Enviado");

  // Segundo toque: devuelve el existente, no duplica
  await sheet.getByRole("button", { name: /Agua o hielo/ }).click();
  await expect(sheet.getByRole("status")).toHaveText(/Ya le avisamos al mozo/);
  let water = await sessionCalls(sessionId!, "water_ice");
  expect(water).toHaveLength(1);

  // El mozo toca "Voy" -> el comensal ve "Mozo en camino" en vivo
  await admin.from("service_calls").update({ status: "acknowledged", acknowledged_at: new Date().toISOString() }).eq("id", water[0].id).throwOnError();
  await expect(page.getByTestId("call-strip")).toContainText("Mozo en camino", { timeout: 3_000 });

  // Resuelto, pero dentro de los 45s: sigue sin duplicar
  await admin.from("service_calls").update({ status: "resolved", resolved_at: new Date().toISOString() }).eq("id", water[0].id).throwOnError();
  const again = await page.request.post("/api/session/call", { data: { type: "water_ice" } });
  expect(again.status()).toBe(200);
  expect((await again.json()).created).toBe(false);
  water = await sessionCalls(sessionId!, "water_ice");
  expect(water).toHaveLength(1);

  // Pedir la cuenta exige forma de pago
  expect((await page.request.post("/api/session/call", { data: { type: "bill" } })).status()).toBe(400);
  await sheet.getByRole("button", { name: /Pedir la cuenta/ }).click();
  await sheet.getByRole("button", { name: "Tarjeta (traer posnet)" }).click();
  await expect(page.getByTestId("call-strip")).toContainText("Cuenta · Tarjeta");

  // Otra forma de pago mientras la cuenta está pendiente: mismo llamado
  const cash = await page.request.post("/api/session/call", { data: { type: "bill_cash" } });
  expect(cash.status()).toBe(200);
  expect((await cash.json()).call.call_type).toBe("bill_card");

  // Ráfaga en paralelo: un solo registro
  const burst = await Promise.all(
    Array.from({ length: 5 }, () => page.request.post("/api/session/call", { data: { type: "waiter" } })),
  );
  expect(burst.filter((r) => r.status() === 201)).toHaveLength(1);
  expect(await sessionCalls(sessionId!, "waiter")).toHaveLength(1);
  expect(await sessionCalls(sessionId!)).toHaveLength(3);
});

test("comandas y llamados en mesa cerrada devuelven 403", async ({ request }) => {
  expect((await request.post("/api/session/order", { data: {} })).status()).toBe(403);
  expect((await request.post("/api/session/call", { data: { type: "waiter" } })).status()).toBe(403);
});
