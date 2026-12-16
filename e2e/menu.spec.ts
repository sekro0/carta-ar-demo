import { expect, test, type Page } from "@playwright/test";
import { admin, directModeSuite } from "./helpers";

directModeSuite();

function watch(page: Page) {
  const errors: string[] = [];
  const notFound: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => r.status() === 404 && notFound.push(r.url()));
  return { errors, notFound };
}

/** Registra cada stream de cámara para comprobar que se apaga al cerrar. */
async function trackCameraStreams(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __streams: MediaStream[] };
    w.__streams = [];
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await original(c);
      w.__streams.push(s);
      return s;
    };
  });
}

async function denyCamera(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permiso denegado", "NotAllowedError"));
  });
}

const DISH = "Bife de chorizo con papas rústicas";
const dialog = (page: Page) => page.locator("[data-slot=dialog-content]");

async function openPlate(page: Page) {
  await page.getByRole("button", { name: /Bife de chorizo/ }).first().click();
  await page.getByRole("button", { name: /Ver en tu plato/ }).click();
  await expect(dialog(page).getByRole("heading", { name: DISH })).toBeVisible();
}

/** Cerrar el visor vuelve al detalle del plato; Escape lo cierra y deja la carta interactiva. */
async function closePlate(page: Page) {
  await dialog(page).getByRole("button", { name: "Cerrar visor" }).click();
  const back = page.getByRole("button", { name: /Ver en tu plato/ });
  await expect(back).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(back).toHaveCount(0);
}

test("carta de M01 renderiza sin errores de hidratación", async ({ page }) => {
  const { errors, notFound } = watch(page);
  await page.goto("/m/M01");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Carta Digital");
  await expect(page.getByText("Mesa abierta")).toBeVisible();
  await expect(page.locator("section[id^='cat-']")).toHaveCount(4);
  await expect(page.locator("section[id^='cat-'] li")).toHaveCount(12);
  await page.waitForLoadState("networkidle");
  expect(errors, errors.join("\n")).toEqual([]);
  expect(notFound).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Ver en tu plato: cámara trasera, aro calibrable y cámara apagada al cerrar", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "cámara en vivo: solo celular");
  await trackCameraStreams(page);
  const { errors, notFound } = watch(page);
  await page.goto("/m/M01");

  for (let i = 0; i < 2; i++) {
    await openPlate(page);
    const d = dialog(page);
    const video = d.locator("video");
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(2);
    await expect(d.getByText("Alineá el aro con el borde de tu plato")).toBeVisible();
    await expect(d.getByText("Ø 28 cm")).toBeVisible();
    await expect(d.getByTestId("plate-measure")).toHaveText("28 cm · 350 g · Para 1 persona");
    await expect(d.getByRole("img", { name: `${DISH} visto desde arriba` })).toBeVisible();

    const overlay = d.getByTestId("plate-overlay");
    const base = (await overlay.boundingBox())!.width;
    const slider = d.getByLabel("Tamaño del plato en pantalla");
    await slider.fill((await slider.getAttribute("min"))!);
    expect((await overlay.boundingBox())!.width).toBeLessThan(base * 0.5);
    await d.getByRole("button", { name: "Restablecer tamaño" }).click();
    expect(Math.round((await overlay.boundingBox())!.width)).toBe(Math.round(base));

    await d.getByRole("button", { name: "Aro guía" }).click();
    await expect(d.getByRole("button", { name: "Aro guía" })).toHaveAttribute("aria-pressed", "false");
    await expect(d.getByText("Alineá el aro con el borde de tu plato")).toHaveCount(0);

    await closePlate(page);
    await expect(page.locator("video")).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window as unknown as { __streams: MediaStream[] }).__streams.flatMap((s) => s.getTracks()).every((t) => t.readyState === "ended"),
        ),
      )
      .toBe(true);
  }
  expect(await page.evaluate(() => (window as unknown as { __streams: MediaStream[] }).__streams.length)).toBe(2);
  expect(errors, errors.join("\n")).toEqual([]);
  expect(notFound).toEqual([]);
});

test("sin permiso de cámara cae a la referencia de escala", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "solo celular");
  await denyCamera(page);
  const { errors, notFound } = watch(page);
  await page.goto("/m/M01");
  await openPlate(page);
  const d = dialog(page);
  await expect(d.getByTestId("plate-scale")).toBeVisible();
  await expect(d.getByText("Sin acceso a la cámara", { exact: false })).toBeVisible();
  await expect(d.getByRole("button", { name: "Reintentar cámara" })).toBeVisible();
  await expect(d.locator("video")).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
  expect(notFound).toEqual([]);
});

test("auditoría mobile 360–430: visor sin overflow y con la barra de pedido a la vista", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "solo celular");
  await denyCamera(page);
  await page.goto("/m/M01");
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 780 });
    await openPlate(page);
    const d = dialog(page);
    const r = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      emoji: /\p{Extended_Pictographic}/u.test(document.body.innerText),
    }));
    expect(r.overflow, `@${width}`).toBeLessThanOrEqual(0);
    expect(r.emoji, `@${width}: emojis`).toBe(false);
    const add = d.getByRole("button", { name: /Agregar al pedido|PIN para pedir/ });
    await expect(add).toBeInViewport();
    expect((await d.getByTestId("plate-scale").boundingBox())!.width).toBeLessThanOrEqual(width);
    await closePlate(page);
  }
});

test("desktop: referencia de escala a proporción real y QR para probar con el celular", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "solo desktop");
  const { errors, notFound } = watch(page);
  await page.goto("/m/M01");
  for (let i = 0; i < 3; i++) {
    await openPlate(page);
    const d = dialog(page);
    const scale = d.getByTestId("plate-scale");
    await expect(scale).toBeVisible();
    await expect(scale.locator("image")).toHaveAttribute("width", "28");
    await expect(scale.locator("image")).toHaveAttribute("href", "/plates/bife.webp");
    await expect(scale.getByText("Plato estándar · 26 cm")).toBeVisible();
    // 28 cm del plato vs 26 cm de la referencia, en la misma escala
    const ratio = await scale.evaluate((svg) => {
      const img = svg.querySelector("image")!.getBoundingClientRect().width;
      const ref = svg.querySelector("circle[fill='#F6F4EF']")!.getBoundingClientRect().width;
      return img / ref;
    });
    expect(ratio).toBeCloseTo(28 / 26, 1);
    await closePlate(page);
  }

  await openPlate(page);
  await dialog(page).getByRole("button", { name: "Probar con cámara en tu celular" }).click();
  await expect(dialog(page).locator("svg[viewBox]").last()).toBeVisible();
  await expect(dialog(page).getByText(/Escaneá con tu celular/)).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(errors, errors.join("\n")).toEqual([]);
  expect(notFound).toEqual([]);
});

test("el QR ?plato= abre el visor directo sobre ese plato", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "solo desktop");
  const { data } = await admin.from("menu_items").select("id").eq("name", DISH).single().throwOnError();
  await page.goto(`/m/M01?plato=${data.id}`);
  await expect(dialog(page).getByRole("heading", { name: DISH })).toBeVisible();
  await expect(dialog(page).getByTestId("plate-scale")).toBeVisible();
});

test("mesa cerrada queda en solo lectura", async ({ page }) => {
  await page.goto("/m/M02");
  await expect(page.getByText("Solo lectura")).toBeVisible();
  await page.getByRole("button", { name: /Bife de chorizo/ }).click();
  await expect(page.getByText("Solicitá la apertura de la mesa al personal para pedir desde acá.")).toBeVisible();
});

test("código inexistente muestra aviso", async ({ page }) => {
  await page.goto("/m/ZZ99");
  await expect(page.getByRole("heading", { name: "Esta mesa no existe" })).toBeVisible();
});
