import { z } from "zod";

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
  topdown_image_url: assetUrl.nullable(),
  plate_diameter_cm: z.number().int("Diámetro en cm enteros").min(8, "Mínimo 8 cm").max(60, "Máximo 60 cm").nullable(),
  portion_label: z.string().trim().max(60, "Máximo 60 caracteres").nullable(),
  dietary_tags: z.array(z.string().trim().min(1).max(30)).max(8),
  prep_time_min: z.number().int().min(0).max(240),
  is_available: z.boolean(),
  sort_order: z.number().int().min(0).max(999),
});
export type DishInput = z.infer<typeof dishSchema>;

export const TABLE_SHAPES = ["square", "round", "rect"] as const;
export type TableShape = (typeof TABLE_SHAPES)[number];

export const tableSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,8}$/, "Código: letras, números o guion (máx. 8)"),
  label: text(40),
  zone: text(30),
  seats: z.number().int().min(1, "Al menos 1 lugar").max(30, "Máximo 30 lugares"),
  sort_order: z.number().int().min(0).max(999),
  shape: z.enum(TABLE_SHAPES),
  pos_x: z.number().min(0).max(100).nullable(),
  pos_y: z.number().min(0).max(100).nullable(),
});
export type TableInput = z.infer<typeof tableSchema>;

export const SERVICE_MODES = ["assisted", "direct"] as const;
export type ServiceMode = (typeof SERVICE_MODES)[number];
/** Cualquier valor desconocido cae al modo seguro: sin comandas desde la mesa. */
export const serviceModeOf = (v: string): ServiceMode => (v === "direct" ? "direct" : "assisted");

export const venueSchema = z.object({
  venue_name: text(60),
  venue_subtitle: z.string().trim().max(80),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color hex #RRGGBB"),
  currency_symbol: text(4),
  require_table_pin: z.boolean(),
  service_mode: z.enum(SERVICE_MODES),
});
export type VenueInput = z.infer<typeof venueSchema>;

const MB = 1024 * 1024;
export const IMAGE_RULE = {
  bucket: "dish-images",
  accept: "image/webp,image/jpeg,image/png",
  warnBytes: 2 * MB,
  maxBytes: 4 * MB,
} as const;
export const IMAGE_HEAD_BYTES = 12;

export type AssetCheck = { ok: false; error: string } | { ok: true; contentType: string; ext: string; warning: string | null };

/** Tipo real por magic bytes (`head` = primeros 12 bytes): el MIME y la extensión que informa el navegador no son confiables. */
export function sniffImage(head: Uint8Array): { contentType: string; ext: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { contentType: "image/jpeg", ext: "jpg" };
  if (head[0] === 0x89 && ascii(1, 4) === "PNG") return { contentType: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { contentType: "image/webp", ext: "webp" };
  return null;
}

export function checkAsset(file: { size: number }, head: Uint8Array): AssetCheck {
  const mb = (file.size / MB).toFixed(1);
  if (file.size > IMAGE_RULE.maxBytes) return { ok: false, error: `Pesa ${mb} MB: el máximo es ${IMAGE_RULE.maxBytes / MB} MB.` };
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };
  const type = sniffImage(head);
  if (!type) return { ok: false, error: "Formato no admitido: usá WebP, JPEG o PNG." };
  const warning =
    file.size > IMAGE_RULE.warnBytes
      ? `Pesa ${mb} MB: en datos móviles puede tardar en cargar. Recomendado < ${IMAGE_RULE.warnBytes / MB} MB.`
      : null;
  return { ok: true, ...type, warning };
}
