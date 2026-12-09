// Íconos PWA neutros (sin marca): plato en trazo hueso sobre grafito; un punto de color distingue Salón y Cocina.
// Uso: node scripts/generate-icons.mjs  (requiere Chromium de Playwright)
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const APPS = { app: null, staff: "#2E8B57", kds: "#D98A1F" };

// viewBox 512; todo dentro del círculo seguro de íconos maskable (radio 40% = 204)
const svg = (dot) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#111214"/>
  <circle cx="256" cy="256" r="148" fill="none" stroke="#F3F2EE" stroke-width="14"/>
  <circle cx="256" cy="256" r="94" fill="none" stroke="#F3F2EE" stroke-opacity="0.45" stroke-width="6"/>
  ${dot ? `<circle cx="362" cy="150" r="30" fill="${dot}" stroke="#111214" stroke-width="10"/>` : ""}
</svg>`;

mkdirSync("public/icons", { recursive: true });
writeFileSync("src/app/icon.svg", svg(null));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, dot] of Object.entries(APPS)) {
  for (const size of [180, 192, 512]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(dot)}`);
    await page.screenshot({ path: `public/icons/${name}-${size}.png` });
  }
}
await browser.close();
console.log("íconos generados en public/icons y src/app/icon.svg");
