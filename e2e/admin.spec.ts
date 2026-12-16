import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { admin, desktop, joinedPage, setServiceMode, staffLogin, tableByCode } from "./helpers";
import type { Tables } from "../src/types/database";

const DISH = "Hamburguesa doble de la casa";
let venueBefore: Tables<"venue_settings">;
const uploaded: string[] = [];

async function openTab(page: Page, name: string) {
  await page.getByRole("tab", { name }).click();
  await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
}

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "consola: solo desktop"));
test.beforeAll(async () => {
  venueBefore = (await admin.from("venue_settings").select("*").limit(1).single().throwOnError()).data;
});
test.afterAll(async () => {
  const { id, venue_name, venue_subtitle, accent_color, currency_symbol, require_table_pin } = venueBefore;
  await admin.from("venue_settings").update({ venue_name, venue_subtitle, accent_color, currency_symbol, require_table_pin }).eq("id", id).throwOnError();
  await admin.from("menu_items").update({ is_available: true }).eq("name", DISH).throwOnError();
  if (uploaded.length) await admin.storage.from("dish-images").remove(uploaded);
});

test("identidad: nombre y color desde /admin se reflejan en vivo en /m/M01", async ({ browser }) => {
  const diner = await joinedPage(browser, "M01");
  const page = await staffLogin(browser, "/admin", "Administración");
  await openTab(page, "Identidad y demo");

  await page.getByLabel("Nombre del local").fill("Parrilla Don Anselmo");
  await page.getByLabel("Color de acento en hex").fill("#1F6F8B");
  await page.getByRole("button", { name: "Publicar en la carta" }).click();
  await expect(page.getByRole("status")).toHaveText("Identidad publicada en la carta");

  // Sin recargar: Realtime -> router.refresh() en el comensal
  await expect(diner.getByRole("heading", { level: 1 })).toHaveText("Parrilla Don Anselmo", { timeout: 5_000 });
  await expect
    .poll(() => diner.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--venue-accent").trim()))
    .toBe("#1F6F8B");
});

test("stock: Agotado en /admin deshabilita el plato al instante en la carta", async ({ browser }) => {
  const diner = await joinedPage(browser, "M01");
  const row = diner.getByRole("button", { name: new RegExp(DISH) }).first();
  await expect(row).not.toContainText("Agotado");

  const page = await staffLogin(browser, "/admin", "Administración");
  await openTab(page, "Carta");
  const toggle = page.getByRole("switch", { name: `Disponibilidad de ${DISH}` });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(toggle).toHaveText("Agotado");

  await expect(row).toContainText("Agotado", { timeout: 5_000 });
  await row.click();
  await expect(diner.getByRole("button", { name: /Agregar al pedido/ })).toHaveCount(0);
  await diner.keyboard.press("Escape");

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(row).not.toContainText("Agotado", { timeout: 5_000 });
});

test("fotos: valida magic bytes y peso, sube la cenital a Storage y previsualiza la escala real", async ({ browser }) => {
  const page = await staffLogin(browser, "/admin", "Administración");
  await openTab(page, "Carta");
  await page.getByRole("button", { name: `Editar ${DISH}` }).click();
  const topdown = page.getByTestId("asset-topdown");
  const topdownFile = page.getByLabel("Archivo para Foto cenital");

  // El navegador dice PNG pero los bytes no lo son
  await topdownFile.setInputFiles({ name: "falso.png", mimeType: "image/png", buffer: Buffer.from("no soy una imagen") });
  await expect(topdown.getByRole("alert")).toHaveText("Formato no admitido: usá WebP, JPEG o PNG.");

  const huge = Buffer.alloc(4 * 1024 * 1024 + 1);
  Buffer.from([0x89, 0x50, 0x4e, 0x47]).copy(huge);
  await topdownFile.setInputFiles({ name: "enorme.png", mimeType: "image/png", buffer: huge });
  await expect(topdown.getByRole("alert")).toContainText("el máximo es 4 MB");

  await page.getByLabel("Archivo para Foto de carta").setInputFiles({
    name: "plato.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("GIF89a"),
  });
  await expect(page.getByTestId("asset-image").getByRole("alert")).toHaveText("Formato no admitido: usá WebP, JPEG o PNG.");

  // WebP real con relleno: el tipo sale de los magic bytes aunque el navegador no informe MIME
  const heavy = Buffer.concat([readFileSync("public/plates/brownie.webp"), Buffer.alloc(2.5 * 1024 * 1024)]);
  await topdownFile.setInputFiles({ name: "cenital", mimeType: "", buffer: heavy });
  const urlInput = topdown.getByLabel("Foto cenital · opcional");
  await expect(urlInput).toHaveValue(/\/storage\/v1\/object\/public\/dish-images\/.+\.webp$/, { timeout: 30_000 });
  uploaded.push((await urlInput.inputValue()).split("/dish-images/")[1]!);
  await expect(topdown).toContainText("Recomendado < 2 MB");

  await page.getByRole("button", { name: "Guardar plato" }).click();
  await expect(page.getByText("Cargá el diámetro real del plato para mostrar la foto cenital.")).toBeVisible();

  await expect(page.getByTestId("plate-preview")).toHaveCount(0);
  await page.getByLabel("Diámetro real del plato (cm)").fill("18");
  await page.getByLabel("Porción / peso").fill("2 medallones · 240 g");
  const preview = page.getByTestId("plate-preview");
  await expect(preview.locator("image")).toHaveAttribute("width", "18");
  await expect(preview.locator("image")).toHaveAttribute("href", await urlInput.inputValue());
  await expect(preview.getByText("Plato estándar · 26 cm")).toBeVisible();

  // Cancelar no guarda nada y borra el archivo huérfano de Storage
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Descartar cambios" }).click();
  const name = uploaded.at(-1)!;
  await expect
    .poll(async () => (await admin.storage.from("dish-images").list("", { search: name })).data?.length ?? -1, { timeout: 10_000 })
    .toBe(0);
  const { data } = await admin.from("menu_items").select("topdown_image_url, plate_diameter_cm").eq("name", DISH).single().throwOnError();
  expect(data).toEqual({ topdown_image_url: null, plate_diameter_cm: null });
});

test("mesas y QR: un QR por mesa y hoja de impresión limpia", async ({ browser }) => {
  const page = await staffLogin(browser, "/admin", "Administración");
  await openTab(page, "Mesas y QR");
  const { count } = await admin.from("tables").select("id", { count: "exact", head: true }).throwOnError();
  const cards = page.getByTestId("qr-card");
  await expect(cards).toHaveCount(count!);
  const m01 = page.locator('[data-testid=qr-card][data-code="M01"]');
  await expect(m01.locator("svg:not([aria-hidden])")).toBeVisible();
  await expect(m01).toContainText("Mesa 01");
  await expect(m01.getByText("http://localhost:3100/m/M01")).toBeHidden();

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("tablist")).toBeHidden();
  await expect(page.getByTestId("admin-table-M01")).toBeHidden();
  await expect(page.getByRole("button", { name: "Imprimir hoja de QRs" })).toBeHidden();
  await expect(page.getByTestId("qr-sheet")).toBeVisible();
  await expect(m01.getByText("http://localhost:3100/m/M01")).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".theme-console")!).backgroundColor)).toBe("rgb(255, 255, 255)");
  await page.screenshot({ path: test.info().outputPath("qrs-print.png"), fullPage: true });
});

test("hub /: identidad, QR a M01, accesos y conteos en vivo", async ({ browser }) => {
  const page = await (await browser.newContext(desktop)).newPage();
  await page.goto("/");
  const { data: venue } = await admin.from("venue_settings").select("venue_name").limit(1).single().throwOnError();
  await expect(page.getByTestId("hub-venue")).toHaveText(venue.venue_name);
  await expect(page.getByTestId("hub-qr")).toHaveAttribute("data-url", "http://localhost:3100/m/M01");
  for (const href of ["/m/M01", "/staff", "/kds", "/admin"]) {
    await expect(page.locator(`nav a[href="${href}"]`)).toBeVisible();
  }

  const calls = page.getByTestId("hub-calls");
  const before = Number(await calls.textContent());
  const m01 = await tableByCode("M01");
  const { data: call } = await admin
    .from("service_calls")
    .insert({ session_id: m01.active_session_id!, table_id: m01.id, call_type: "water_ice" })
    .select("id")
    .single()
    .throwOnError();
  try {
    await expect(calls).toHaveText(String(before + 1), { timeout: 5_000 });
  } finally {
    await admin.from("service_calls").delete().eq("id", call.id).throwOnError();
  }
  await expect(calls).toHaveText(String(before), { timeout: 5_000 });
});

test("acceso: /admin solo para rol admin", async ({ browser }) => {
  const waiter = await staffLogin(browser, "/staff", "Salón");
  await waiter.goto("/admin");
  await expect(waiter.getByRole("heading", { name: "Tu usuario no tiene acceso al panel de administración" })).toBeVisible();

  const anon = await (await browser.newContext(desktop)).newPage();
  await anon.goto("/admin");
  await expect(anon).toHaveURL(/\/login\?next=%2Fadmin/);
});

test("reiniciar escenario de demo: limpia el salón y deja M01 abierta y vacía", async ({ browser }) => {
  const m01 = await tableByCode("M01");
  const m03 = await tableByCode("M03");
  expect(m03.active_session_id).toBeNull();
  // Ensucia el salón: llamado en M01 y M03 abierta
  await admin.from("service_calls").insert({ session_id: m01.active_session_id!, table_id: m01.id, call_type: "waiter" }).throwOnError();
  const { data: s3 } = await admin.from("table_sessions").insert({ table_id: m03.id }).select("id").single().throwOnError();
  await admin.from("tables").update({ active_session_id: s3.id }).eq("id", m03.id).throwOnError();
  await setServiceMode("direct");

  const page = await staffLogin(browser, "/admin", "Administración");
  await openTab(page, "Identidad y demo");
  await page.getByRole("button", { name: "Reiniciar escenario de demo" }).click();
  await page.getByRole("button", { name: "Reiniciar ahora" }).click();
  await expect(page.getByRole("status")).toHaveText("Demo reiniciada: Mesa 01 abierta y vacía");

  const { data: tables } = await admin.from("tables").select("code, active_session_id").throwOnError();
  expect(tables.filter((t) => t.active_session_id).map((t) => t.code)).toEqual(["M01"]);
  const after = await tableByCode("M01");
  expect(after.active_session_id).not.toBe(m01.active_session_id);
  const { count: calls } = await admin.from("service_calls").select("id", { count: "exact", head: true }).throwOnError();
  const { count: orders } = await admin.from("orders").select("id", { count: "exact", head: true }).throwOnError();
  expect([calls, orders]).toEqual([0, 0]);
  const { data: venue } = await admin.from("venue_settings").select("service_mode").limit(1).single().throwOnError();
  expect(venue.service_mode).toBe("assisted");

  // El comensal entra a la M01 nueva sin pasos extra
  await joinedPage(browser, "M01");
});

test("mapa: arrastrar una mesa en /admin guarda su posición y /staff la muestra en el mismo lugar", async ({ browser }) => {
  const before = await tableByCode("M03");
  const page = await staffLogin(browser, "/admin", "Administración");
  await openTab(page, "Mesas y QR");
  const map = page.getByTestId("floor-map");
  const table = page.getByTestId("admin-table-M03");
  const box = (await table.boundingBox())!;
  const area = (await map.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.7, { steps: 8 });
  await page.mouse.up();
  try {
    await expect.poll(async () => (await tableByCode("M03")).pos_y, { timeout: 5_000 }).toBe(70);
    expect((await tableByCode("M03")).pos_x).toBe(50);
    await expect(page.getByRole("button", { name: "Sin cambios" })).toBeVisible();

    const staff = await staffLogin(browser, "/staff", "Salón");
    const marker = staff.getByTestId("map-table-M03");
    await expect(marker).toHaveAttribute("style", /left: 50%; top: 70%/);
  } finally {
    await admin.from("tables").update({ pos_x: before.pos_x, pos_y: before.pos_y }).eq("id", before.id).throwOnError();
  }
});
