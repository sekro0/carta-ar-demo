import { z } from "zod";
import { dimensionsSchema } from "./menu";

const text = (max: number) => z.string().trim().min(1, "Obligatorio").max(max, `Máximo ${max} caracteres`);
const assetUrl = z
  .string()
  .trim()
  .refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "URL https o ruta /public");

export const categorySchema = z.object({
  name: text(60),
  sort_order: z.number().int().min(0).max(999),
  is_active: z.boolean(),
});

export const dishSchema = z.object({
  category_id: z.uuid("Elegí una categoría"),
  name: text(80),
  description: z.string().trim().max(400),
  price_cents: z.number().int().min(0).max(100_000_000),
  image_url: assetUrl,
  model_glb_url: assetUrl.nullable(),
  model_usdz_url: assetUrl.nullable(),
  dimensions_cm: dimensionsSchema.nullable(),
  dietary_tags: z.array(z.string().trim().min(1).max(30)).max(8),
  prep_time_min: z.number().int().min(0).max(240),
  is_available: z.boolean(),
  sort_order: z.number().int().min(0).max(999),
});
export type DishInput = z.infer<typeof dishSchema>;

export const tableSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,8}$/, "Código: letras, números o guion (máx. 8)"),
  label: text(40),
  zone: text(30),
  seats: z.number().int().min(1).max(30),
  sort_order: z.number().int().min(0).max(999),
});
export type TableInput = z.infer<typeof tableSchema>;

export const venueSchema = z.object({
  venue_name: text(60),
  venue_subtitle: z.string().trim().max(80),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color hex #RRGGBB"),
  currency_symbol: text(4),
  require_table_pin: z.boolean(),
});
export type VenueInput = z.infer<typeof venueSchema>;

export type AssetKind = "image" | "glb" | "usdz";

const MB = 1024 * 1024;
export const ASSET_RULES: Record<
  AssetKind,
  { bucket: "dish-images" | "dish-models"; accept: string; types: string[]; warnBytes: number; maxBytes: number }
> = {
  image: {
    bucket: "dish-images",
    accept: "image/webp,image/jpeg,image/png",
    types: ["image/webp", "image/jpeg", "image/png"],
    warnBytes: 2 * MB,
    maxBytes: 3 * MB,
  },
  glb: { bucket: "dish-models", accept: ".glb", types: ["model/gltf-binary"], warnBytes: 6 * MB, maxBytes: 10 * MB },
  usdz: { bucket: "dish-models", accept: ".usdz", types: ["model/vnd.usdz+zip"], warnBytes: 6 * MB, maxBytes: 10 * MB },
};

export type AssetCheck = { ok: false; error: string } | { ok: true; contentType: string; warning: string | null };

/** Valida tipo y peso. `head` son los primeros bytes: el MIME que informa el navegador para .glb/.usdz no es confiable. */
export function checkAsset(kind: AssetKind, file: { name: string; type: string; size: number }, head: Uint8Array): AssetCheck {
  const rule = ASSET_RULES[kind];
  const mb = (file.size / MB).toFixed(1);
  if (file.size > rule.maxBytes) return { ok: false, error: `Pesa ${mb} MB: el máximo es ${rule.maxBytes / MB} MB.` };
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };

  const ascii = String.fromCharCode(...head.slice(0, 4));
  let contentType: string;
  if (kind === "image") {
    if (!rule.types.includes(file.type)) return { ok: false, error: "Formato no admitido: usá WebP, JPEG o PNG." };
    contentType = file.type;
  } else if (kind === "glb") {
    if (!file.name.toLowerCase().endsWith(".glb") || ascii !== "glTF")
      return { ok: false, error: "No es un .glb válido (glTF binario)." };
    contentType = "model/gltf-binary";
  } else {
    if (!file.name.toLowerCase().endsWith(".usdz") || ascii !== "PK\u0003\u0004")
      return { ok: false, error: "No es un .usdz válido." };
    contentType = "model/vnd.usdz+zip";
  }
  const warning =
    file.size > rule.warnBytes ? `Pesa ${mb} MB: en datos móviles puede tardar en cargar. Recomendado < ${rule.warnBytes / MB} MB.` : null;
  return { ok: true, contentType, warning };
}
