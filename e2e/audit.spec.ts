import { expect, test, type Page } from "@playwright/test";
import { admin, desktop, staffLogin, tableByCode, directModeSuite } from "./helpers";

directModeSuite();

// Auditoría Anti-AI Slop y responsive sobre las pantallas reales (corre en el proyecto desktop, cambia el viewport a mano).
const EMOJI = /\p{Extended_Pictographic}/u;

async function audit(page: Page, label: string) {
  const r = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    text: document.body.innerText,
  }));
  expect(r.overflow, `${label}: overflow horizontal`).toBeLessThanOrEqual(0);
  expect(EMOJI.test(r.text), `${label}: emojis en UI`).toBe(false);
}

/** Botones visibles de la consola con menos de 48px de alto. */
async function smallTargets(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, header button, main a")]
      .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height < 47.5)
      .map((el) => `${el.textContent?.trim() || el.getAttribute("aria-label")} (${Math.round(el.getBoundingClientRect().height)}px)`),
  );
}

const fontOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);

let callId: string | null = null;
let orderId: string | null = null;

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "auditoría: corre una vez"));
test.beforeAll(async () => {
  // Contenido real en salón y cocina para auditar tarjetas con datos
  const m01 = await tableByCode("M01");
  const { data: dish } = await admin.from("menu_items").select("id, name, price_cents").eq("name", "Bife de chorizo con papas rústicas").single().throwOnError();
  const { data: order } = await admin
    .from("orders")
    .insert({ session_id: m01.active_session_id!, table_id: m01.id, total_cents: dish.price_cents * 2 })
    .select("id")
    .single()
    .throwOnError();
  orderId = order.id;
  await admin
    .from("order_items")
    .insert({ order_id: order.id, menu_item_id: dish.id, item_name_snapshot: dish.name, unit_price_cents: dish.price_cents, quantity: 2, notes: "uno jugoso, uno a punto" })
    .throwOnError();
  const { data: call } = await admin
    .from("service_calls")
    .insert({ session_id: m01.active_session_id!, table_id: m01.id, call_type: "bill_card" })
    .select("id")
    .single()
    .throwOnError();
  callId = call.id;
});
test.afterAll(async () => {
  if (orderId) await admin.from("orders").delete().eq("id", orderId).throwOnError();
  if (callId) await admin.from("service_calls").delete().eq("id", callId).throwOnError();
});

test("comensal /m/M01: sin overflow de 360 a 430px, con drawers abiertos, tipografía editorial", async ({ browser }) => {
  for (const width of [360, 390, 430]) {
    const page = await (await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true })).newPage();
    await page.goto("/m/M01");
    await expect(page.getByRole("button", { name: /Pedido de la mesa/ })).toBeEnabled();
    await audit(page, `/m/M01 @${width}`);

    await page.getByRole("button", { name: /Bife de chorizo/ }).first().click();
    await expect(page.getByRole("button", { name: /Agregar al pedido/ })).toBeVisible();
    await audit(page, `detalle de plato @${width}`);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Pedido de la mesa/ }).click();
    await expect(page.locator("[data-slot=drawer-content]")).toBeVisible();
    await audit(page, `Mi mesa @${width}`);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Llamar al mozo" }).click();
    await audit(page, `llamar al mozo @${width}`);
    await page.context().close();
  }
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await page.goto("/m/M01");
  expect(await fontOf(page, "h1")).toContain("Instrument Serif");
  expect(await fontOf(page, "[data-testid=cart-count]")).toContain("JetBrains Mono");
});

test("salón y cocina: tablet 768-1024 y celular de mozo, táctiles >= 48px, sin overflow", async ({ browser }) => {
  const staff = await staffLogin(browser, "/staff", "Salón");
  const kitchen = await staffLogin(browser, "/kds", "Cocina");
  await expect(staff.getByTestId("call-card").first()).toBeVisible();
  await expect(kitchen.getByTestId("kds-order").first()).toBeVisible();

  for (const [w, h] of [[768, 1024], [1024, 768], [390, 844]] as const) {
    for (const [page, label] of [[staff, "/staff"], [kitchen, "/kds"]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await audit(page, `${label} @${w}x${h}`);
      expect(await smallTargets(page), `${label} @${w}: botones < 48px`).toEqual([]);
    }
  }
  for (const page of [staff, kitchen]) {
    expect(await fontOf(page, "main")).toContain("DM Sans");
    expect(await page.locator("h1, h2, h3").evaluateAll((els) => els.some((e) => getComputedStyle(e).fontFamily.includes("Instrument")))).toBe(false);
  }
});

test("hub, login y admin: sin overflow en celular ni tablet, consola sin serif", async ({ browser }) => {
  const page = await (await browser.newContext(desktop)).newPage();
  const adminPage = await staffLogin(browser, "/admin", "Administración");
  for (const width of [390, 768, 1024]) {
    for (const path of ["/", "/login"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await audit(page, `${path} @${width}`);
    }
    await adminPage.setViewportSize({ width, height: 900 });
    for (const tab of ["Resumen", "Carta", "Mesas y QR", "Identidad y demo"]) {
      await adminPage.getByRole("tab", { name: tab }).click();
      await audit(adminPage, `/admin ${tab} @${width}`);
    }
  }
  // Admin ve las 3 pestañas de consola en el header: también tiene que entrar en un celular
  for (const path of ["/staff", "/kds"]) {
    await adminPage.setViewportSize({ width: 360, height: 800 });
    await adminPage.goto(path);
    await expect(adminPage.getByRole("button", { name: /Sonido:/ })).toBeVisible();
    await audit(adminPage, `${path} admin @360`);
    expect(await smallTargets(adminPage), `${path} admin @360: botones < 48px`).toEqual([]);
  }
  await adminPage.setViewportSize({ width: 1024, height: 900 });
  await adminPage.goto("/admin#menu");
  await adminPage.getByRole("button", { name: "Nuevo plato" }).click();
  expect(await fontOf(adminPage, "[data-slot=dialog-title]")).toContain("DM Sans");
  await page.goto("/");
  expect(await fontOf(page, "h1")).toContain("DM Sans");
});

test("PWA: manifests instalables, íconos y theme-color por pantalla", async ({ browser }) => {
  const page = await (await browser.newContext(desktop)).newPage();
  for (const [file, start] of [["/manifest.json", "/"], ["/staff.manifest.json", "/staff"], ["/kds.manifest.json", "/kds"]]) {
    const res = await page.request.get(file);
    expect(res.status(), file).toBe(200);
    const m = await res.json();
    expect(m).toMatchObject({ start_url: start, display: "fullscreen", theme_color: "#111214", background_color: "#111214" });
    for (const size of ["192x192", "512x512"]) expect(m.icons.some((i: { sizes: string }) => i.sizes === size)).toBe(true);
    expect(m.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
    for (const icon of m.icons as { src: string }[]) expect((await page.request.get(icon.src)).status(), icon.src).toBe(200);
  }

  const staff = await staffLogin(browser, "/staff", "Salón");
  await expect(staff.locator('link[rel="manifest"]')).toHaveAttribute("href", "/staff.manifest.json");
  await expect(staff.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#111214");
  await expect(staff.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(staff.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/icons/staff-180.png");

  await page.goto("/m/M01");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#F6F4EF");
  await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /icon\.svg/);
});
