import { expect, test, type Browser, type Page } from "@playwright/test";
import { admin, mobile, tableByCode } from "./helpers";

const desktop = { viewport: { width: 1280, height: 800 } };
let m02SessionsBefore: string[] = [];

async function restoreM02() {
  const t = await tableByCode("M02");
  await admin.from("tables").update({ active_session_id: null }).eq("id", t.id).throwOnError();
  // Borra solo las sesiones creadas durante el test (cascade: comandas, ítems, llamados, carrito)
  const { data } = await admin.from("table_sessions").select("id").eq("table_id", t.id).throwOnError();
  const created = data.map((s) => s.id).filter((id) => !m02SessionsBefore.includes(id));
  if (created.length) await admin.from("table_sessions").delete().in("id", created).throwOnError();
}

async function login(browser: Browser, path: string, role: "Salón" | "Cocina"): Promise<Page> {
  const page = await (await browser.newContext(desktop)).newPage();
  await page.goto(path);
  await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
  await page.getByRole("button", { name: `Entrar como ${role}` }).click();
  // La server action va a Supabase Auth (sign-in + perfil) y renderiza la consola: margen para latencia real.
  await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 15_000 });
  return page;
}

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "consola: solo desktop"));
test.beforeAll(async () => {
  const t = await tableByCode("M02");
  expect(t.active_session_id, "M02 debe arrancar cerrada").toBeNull();
  const { data } = await admin.from("table_sessions").select("id").eq("table_id", t.id).throwOnError();
  m02SessionsBefore = data.map((s) => s.id);
});
test.afterAll(restoreM02);

test("flujo completo: abrir M02, pedir y llamar, cocina hasta Listo, entregar y cerrar", async ({ browser }) => {
  const { data: burger } = await admin.from("menu_items").select("price_cents").eq("name", "Hamburguesa doble de la casa").single().throwOnError();

  // 1. Login del mozo y apertura de M02
  const staff = await login(browser, "/staff", "Salón");
  const tile = staff.getByTestId("table-M02");
  await expect(tile).toHaveAttribute("data-state", "Libre");
  await tile.getByRole("button", { name: "Abrir mesa" }).click();
  await expect(tile).toHaveAttribute("data-state", "Ocupada");

  const sound = staff.getByRole("button", { name: /Sonido:/ });
  await expect(sound).toHaveText(/Silenciado/);
  await sound.click();
  await expect(sound).toHaveText(/Activado/);
  await expect(sound).toHaveAttribute("aria-pressed", "true");

  // 2. Comensal en M02: pide y llama
  const diner = await (await browser.newContext(mobile)).newPage();
  await diner.goto("/m/M02");
  await expect(diner.getByRole("button", { name: /Pedido de la mesa/ })).toBeEnabled();
  await diner.getByRole("button", { name: /Hamburguesa doble/ }).first().click();
  await diner.getByRole("button", { name: /Agregar al pedido/ }).click();
  await expect(diner.getByTestId("cart-count")).toHaveText("1");
  await diner.getByRole("button", { name: /Pedido de la mesa/ }).click();
  await diner.getByRole("button", { name: "Enviar pedido a cocina" }).click();
  await diner.getByRole("button", { name: /Confirmar envío/ }).click();
  const dinerStatus = diner.locator("[data-slot=drawer-content]").getByTestId("order-status");
  await expect(dinerStatus).toHaveText("Enviado");
  await diner.keyboard.press("Escape");

  await diner.getByRole("button", { name: "Llamar al mozo" }).click();
  await diner.getByRole("button", { name: /Hablar con un mozo/ }).click();
  await expect(diner.getByTestId("call-strip")).toContainText("Enviado");
  await diner.keyboard.press("Escape");

  // 3. Salón: llamado con cronómetro SLA en vivo, Voy y Resuelto
  const call = staff.locator('[data-testid=call-card][data-table="M02"]');
  await expect(call).toBeVisible({ timeout: 3_000 });
  await expect(call).toContainText("Hablar con un mozo");
  await expect(tile).toHaveAttribute("data-state", "Llamando");
  const timer = call.getByTestId("sla-timer");
  await expect(timer).toHaveText(/^\d{2}:\d{2}$/);
  await expect(timer).toHaveAttribute("data-level", "ok");
  const first = await timer.textContent();
  await expect(timer).not.toHaveText(first!, { timeout: 2_500 });

  await call.getByRole("button", { name: "Voy" }).click();
  await expect(diner.getByTestId("call-strip")).toContainText("Mozo en camino", { timeout: 3_000 });
  await call.getByRole("button", { name: "Resuelto" }).click();
  await expect(call).toHaveCount(0);
  await expect(diner.getByTestId("call-strip")).toHaveCount(0, { timeout: 3_000 });

  // 4. Cocina: Iniciar preparación -> Listo, impactando en salón y en el comensal
  await diner.getByRole("button", { name: /Pedido de la mesa/ }).click();
  const kitchen = await login(browser, "/kds", "Cocina");
  const ticket = kitchen.getByTestId("kds-order").filter({ hasText: "Mesa 02" });
  await expect(ticket).toBeVisible();
  await expect(ticket).toContainText("Hamburguesa doble de la casa");

  await ticket.getByRole("button", { name: "Iniciar preparación" }).click();
  await expect(ticket).toContainText("En preparación");
  await expect(dinerStatus).toHaveText("En cocina", { timeout: 3_000 });

  await ticket.getByRole("button", { name: "Marcar listo para retirar" }).click();
  await expect(ticket).toHaveCount(0);
  await expect(dinerStatus).toHaveText("Listo", { timeout: 3_000 });
  await expect(tile).toHaveAttribute("data-state", "Pedido listo", { timeout: 3_000 });

  // 5. Salón: Entregado
  const ready = staff.getByTestId("ready-order").filter({ hasText: "M02" });
  await expect(ready).toBeVisible();
  await ready.getByRole("button", { name: "Entregado" }).click();
  await expect(ready).toHaveCount(0);
  await expect(dinerStatus).toHaveText("Entregado", { timeout: 3_000 });

  // 6. Cerrar M02 con resumen del consumo
  await tile.getByRole("button", { name: "Cerrar mesa" }).click();
  const total = `$ ${new Intl.NumberFormat("es-AR").format(burger.price_cents / 100)}`;
  await expect(staff.getByTestId("close-total")).toHaveText(total);
  await staff.getByRole("button", { name: "Confirmar cierre" }).click();
  await expect(tile).toHaveAttribute("data-state", "Libre");
  await expect(diner.getByText("Solo lectura")).toBeVisible({ timeout: 3_000 });
  expect((await diner.request.post("/api/session/call", { data: { type: "waiter" } })).status()).toBe(403);
});

test("acceso por rol: cocina no entra al salón y sin sesión se redirige a /login", async ({ browser }) => {
  const kitchen = await login(browser, "/kds", "Cocina");
  await kitchen.goto("/staff");
  await expect(kitchen.getByRole("heading", { name: "Tu usuario no tiene acceso al salón" })).toBeVisible();

  const anon = await (await browser.newContext(desktop)).newPage();
  await anon.goto("/kds");
  await expect(anon).toHaveURL(/\/login\?next=%2Fkds/);
});
