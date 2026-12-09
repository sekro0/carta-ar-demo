import { expect, test, type Page } from "@playwright/test";

function watch(page: Page) {
  const errors: string[] = [];
  const notFound: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => r.status() === 404 && notFound.push(r.url()));
  return { errors, notFound };
}

async function countWebGLContexts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __webgl: number };
    w.__webgl = 0;
    const original = HTMLCanvasElement.prototype.getContext;
    const seen = new WeakSet<object>();
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      const ctx = (original as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest);
      if (ctx && type.startsWith("webgl") && !seen.has(ctx)) {
        seen.add(ctx);
        w.__webgl++;
      }
      return ctx;
    } as typeof original;
  });
}

const DISH_3D = "Ensalada mediterránea";

async function openViewer(page: Page) {
  await page.getByRole("button", { name: new RegExp(DISH_3D) }).first().click();
  await page.getByRole("button", { name: /Ver en 3D \/ En tu mesa/ }).click();
  await expect(page.locator("[data-slot=dialog-content]").getByRole("heading", { name: DISH_3D })).toBeVisible();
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

test("visor 3D carga el GLB a escala fija y un único contexto WebGL", async ({ page }) => {
  await countWebGLContexts(page);
  const { errors, notFound } = watch(page);
  await page.goto("/m/M01");

  const glb = page.waitForResponse((r) => r.url().endsWith("/models/ensalada-mediterranea.glb"));
  await openViewer(page);
  expect((await glb).status()).toBe(200);

  const viewer = page.locator("model-viewer");
  await page.waitForFunction(() => (document.querySelector("model-viewer") as unknown as { loaded: boolean } | null)?.loaded === true);
  await expect(viewer).toHaveAttribute("ar-scale", "fixed");
  await expect(viewer).toHaveAttribute("ar-modes", "webxr scene-viewer quick-look");
  expect(await viewer.getAttribute("ios-src")).toBeNull();
  await expect(page.getByText("Ancho")).toBeVisible();

  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Cerrar visor" }).click();
    await expect(viewer).toHaveCount(0);
    await page.getByRole("button", { name: /Ver en 3D \/ En tu mesa/ }).click();
    await expect(viewer).toHaveCount(1);
  }

  const contexts = await page.evaluate(() => (window as unknown as { __webgl: number }).__webgl);
  expect(contexts).toBeLessThanOrEqual(1);
  expect(errors, errors.join("\n")).toEqual([]);
  expect(notFound).toEqual([]);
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

test("desktop sin AR ofrece QR para proyectar", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "solo desktop");
  await page.goto("/m/M01");
  await openViewer(page);
  await page.getByRole("button", { name: "Proyectar en tu mesa" }).click();
  await expect(page.locator("[data-slot=dialog-content] svg[viewBox]").first()).toBeVisible();
  await expect(page.getByText(/Escaneá con tu celular/)).toBeVisible();
});
