import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { admin, desktop, joinedPage, staffLogin, tableByCode } from "./helpers";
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
  if (uploaded.length) await admin.storage.from("dish-models").remove(uploaded);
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

test("assets: valida MIME y peso, sube .glb a Storage y abre la vista previa 3D", async ({ browser }) => {
  const page = await staffLogin(browser, "/admin", "Administración");
  await page.getByRole("button", { name: `Editar ${DISH}` }).click();
  const glbFile = page.getByLabel("Archivo para Modelo .glb");
  const glbAlert = page.getByTestId("asset-glb").getByRole("alert");

  await glbFile.setInputFiles({ name: "falso.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("no soy un modelo") });
  await expect(glbAlert).toHaveText("No es un .glb válido (glTF binario).");

  const huge = Buffer.alloc(10 * 1024 * 1024 + 1);
  huge.write("glTF");
  await glbFile.setInputFiles({ name: "enorme.glb", mimeType: "model/gltf-binary", buffer: huge });
  await expect(glbAlert).toContainText("el máximo es 10 MB");

  const heavy = Buffer.concat([readFileSync("public/models/hamburguesa.glb"), Buffer.alloc(6.5 * 1024 * 1024)]);
  await page.getByLabel("Archivo para Foto · WebP, JPEG o PNG hasta 3 MB").setInputFiles({
    name: "plato.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("GIF89a"),
  });
  await expect(page.getByTestId("asset-image").getByRole("alert")).toHaveText("Formato no admitido: usá WebP, JPEG o PNG.");

  await glbFile.setInputFiles({ name: "hamburguesa.glb", mimeType: "", buffer: heavy });
  const urlInput = page.getByTestId("asset-glb").getByLabel("Modelo .glb · opcional");
  await expect(urlInput).toHaveValue(/\/storage\/v1\/object\/public\/dish-models\/.+\.glb$/, { timeout: 30_000 });
  uploaded.push((await urlInput.inputValue()).split("/dish-models/")[1]!);
  await expect(page.getByTestId("asset-glb")).toContainText("Recomendado < 6 MB");

  await page.getByRole("button", { name: "Ver vista previa 3D" }).click();
  await expect(page.locator("model-viewer")).toHaveCount(1);
  await expect(page.getByTestId("model-preview")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });

  // Cancelar no guarda la URL nueva, desmonta el visor y borra el archivo huérfano de Storage
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.locator("model-viewer")).toHaveCount(0);
  const name = uploaded.at(-1)!;
  await expect
    .poll(async () => (await admin.storage.from("dish-models").list("", { search: name })).data?.length ?? -1, { timeout: 10_000 })
    .toBe(0);
  const { data } = await admin.from("menu_items").select("model_glb_url").eq("name", DISH).single().throwOnError();
  expect(data.model_glb_url).toBe("/models/hamburguesa.glb");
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

  // El comensal entra a la M01 nueva sin pasos extra
  await joinedPage(browser, "M01");
});
