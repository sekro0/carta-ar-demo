import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/types/database";

export type CartItem = Pick<Tables<"cart_items">, "id" | "menu_item_id" | "quantity" | "notes" | "added_by" | "created_at">;

const COLUMNS = "id, menu_item_id, quantity, notes, added_by, created_at";
const MAX_QTY = 20;

export async function listCart(sessionId: string): Promise<CartItem[]> {
  const { data } = await createAdminClient()
    .from("cart_items")
    .select(COLUMNS)
    .eq("session_id", sessionId)
    .order("created_at")
    .throwOnError();
  return data;
}

export async function isDishAvailable(menuItemId: string) {
  const { data } = await createAdminClient()
    .from("menu_items")
    .select("is_available")
    .eq("id", menuItemId)
    .maybeSingle()
    .throwOnError();
  return data?.is_available === true;
}

/** Suma a una línea existente del mismo comensal con las mismas notas para no duplicar entradas. */
export async function addToCart(
  sessionId: string,
  item: { menuItemId: string; quantity: number; notes?: string; addedBy: string },
): Promise<CartItem> {
  const db = createAdminClient();
  const notes = item.notes || null;
  let match = db
    .from("cart_items")
    .select(COLUMNS)
    .eq("session_id", sessionId)
    .eq("menu_item_id", item.menuItemId)
    .eq("added_by", item.addedBy);
  match = notes === null ? match.is("notes", null) : match.eq("notes", notes);
  const { data: existing } = await match.limit(1).maybeSingle().throwOnError();

  if (existing) {
    const { data } = await db
      .from("cart_items")
      .update({ quantity: Math.min(MAX_QTY, existing.quantity + item.quantity) })
      .eq("id", existing.id)
      .select(COLUMNS)
      .single()
      .throwOnError();
    return data;
  }

  const { data } = await db
    .from("cart_items")
    .insert({ session_id: sessionId, menu_item_id: item.menuItemId, quantity: item.quantity, notes, added_by: item.addedBy })
    .select(COLUMNS)
    .single()
    .throwOnError();
  return data;
}

export async function updateCartItem(
  sessionId: string,
  id: string,
  changes: { quantity?: number; notes?: string | null },
): Promise<CartItem | null> {
  const { data } = await createAdminClient()
    .from("cart_items")
    .update({ ...changes, ...(changes.notes !== undefined && { notes: changes.notes || null }) })
    .eq("id", id)
    .eq("session_id", sessionId)
    .select(COLUMNS)
    .maybeSingle()
    .throwOnError();
  return data;
}

export async function removeCartItem(sessionId: string, id: string) {
  const { data } = await createAdminClient()
    .from("cart_items")
    .delete()
    .eq("id", id)
    .eq("session_id", sessionId)
    .select("id")
    .throwOnError();
  return data.length > 0;
}
