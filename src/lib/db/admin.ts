import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables, TablesUpdate } from "@/types/database";
import { IMAGE_RULE, type DishInput, type TableInput, type VenueInput } from "@/lib/validators/admin";

// Escrituras del panel admin: corren en el navegador con la sesión del admin; RLS exige rol admin.
type Db = SupabaseClient<Database>;

export type AdminCategory = Tables<"categories">;
export type AdminDish = Tables<"menu_items">;
export type AdminTable = Tables<"tables">;
export type Venue = Tables<"venue_settings">;
export type TodayOrder = { total_cents: number; status: string; order_items: { item_name_snapshot: string; quantity: number }[] };
export type AdminData = {
  venue: Venue;
  categories: AdminCategory[];
  dishes: AdminDish[];
  tables: AdminTable[];
  today: TodayOrder[];
};

export async function loadAdmin(db: Db): Promise<AdminData> {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const [venue, categories, dishes, tables, today] = await Promise.all([
    db.from("venue_settings").select("*").limit(1).single().throwOnError(),
    db.from("categories").select("*").order("sort_order").order("name").throwOnError(),
    db.from("menu_items").select("*").order("sort_order").order("name").throwOnError(),
    db.from("tables").select("*").order("sort_order").order("code").throwOnError(),
    db
      .from("orders")
      .select("total_cents, status, order_items(item_name_snapshot, quantity)")
      .gte("created_at", midnight.toISOString())
      .neq("status", "cancelled")
      .throwOnError(),
  ]);
  return { venue: venue.data, categories: categories.data, dishes: dishes.data, tables: tables.data, today: today.data };
}

/** Reasigna sort_order 0..n según el orden de `ids` (subir/bajar en el panel). */
export async function reorder(db: Db, table: "categories" | "menu_items", ids: string[]) {
  await Promise.all(ids.map((id, i) => db.from(table).update({ sort_order: i }).eq("id", id).throwOnError()));
}

export async function saveCategory(db: Db, id: string | null, values: TablesUpdate<"categories"> & { name: string }) {
  if (id) await db.from("categories").update(values).eq("id", id).throwOnError();
  else await db.from("categories").insert(values).throwOnError();
}

export async function deleteCategory(db: Db, id: string) {
  await db.from("categories").delete().eq("id", id).throwOnError();
}

export async function saveDish(db: Db, id: string | null, values: DishInput) {
  if (id) await db.from("menu_items").update(values).eq("id", id).throwOnError();
  else await db.from("menu_items").insert(values).throwOnError();
}

export async function setDishAvailable(db: Db, id: string, isAvailable: boolean) {
  await db.from("menu_items").update({ is_available: isAvailable }).eq("id", id).throwOnError();
}

export async function deleteDish(db: Db, id: string) {
  await db.from("menu_items").delete().eq("id", id).throwOnError();
}

export async function saveTable(db: Db, id: string | null, values: TableInput) {
  if (id) await db.from("tables").update(values).eq("id", id).throwOnError();
  else await db.from("tables").insert(values).throwOnError();
}

export async function createTables(db: Db, rows: TableInput[]) {
  const { data } = await db.from("tables").insert(rows).select("id").throwOnError();
  return data.map((r) => r.id);
}

export async function moveTable(db: Db, id: string, x: number, y: number) {
  await db.from("tables").update({ pos_x: x, pos_y: y }).eq("id", id).throwOnError();
}

export async function deleteTable(db: Db, id: string) {
  await db.from("tables").delete().eq("id", id).is("active_session_id", null).throwOnError();
}

export async function saveVenue(db: Db, id: string, values: VenueInput) {
  await db.from("venue_settings").update(values).eq("id", id).throwOnError();
}

export async function resetDemo(db: Db) {
  const { data } = await db.rpc("reset_demo").throwOnError();
  return data[0];
}

export async function uploadAsset(db: Db, file: File, contentType: string, ext: string) {
  const { bucket } = IMAGE_RULE;
  const path = `${crypto.randomUUID()}.${ext}`;
  // Blob con el tipo detectado: con un File sin MIME, Storage recibe application/octet-stream y lo rechaza.
  const body = new Blob([file], { type: contentType });
  const { error } = await db.storage.from(bucket).upload(path, body, { contentType, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Borra fotos subidas por el panel (URLs públicas de dish-images); ignora rutas /public y URLs externas. */
export async function removeAssets(db: Db, urls: Iterable<string>) {
  const byBucket = new Map<string, string[]>();
  for (const url of urls) {
    const match = /\/storage\/v1\/object\/public\/(dish-images)\/(.+)$/.exec(url);
    if (match) byBucket.set(match[1]!, [...(byBucket.get(match[1]!) ?? []), decodeURIComponent(match[2]!)]);
  }
  for (const [bucket, paths] of byBucket) {
    const { data, error } = await db.storage.from(bucket).remove(paths);
    if (error) throw new Error(error.message);
    if (data.length < paths.length) throw new Error(`No se pudieron borrar ${paths.length - data.length} archivos de ${bucket}`);
  }
}

/** Postgres FK restrict → mensaje para el admin. */
export function adminErrorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/menu_items_category_id_fkey/.test(msg)) return "La categoría tiene platos: movelos o borralos antes.";
  if (/order_items_menu_item_id_fkey/.test(msg)) return "El plato figura en comandas: marcalo Agotado en lugar de borrarlo.";
  if (/tables_code_key|duplicate key/.test(msg)) return "Ya existe una mesa con ese código.";
  return msg || "No se pudo guardar";
}
