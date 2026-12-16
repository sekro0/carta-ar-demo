import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/types/database";

export type OrderLine = Pick<Tables<"order_items">, "id" | "item_name_snapshot" | "unit_price_cents" | "quantity" | "notes">;
export type TableOrder = Pick<Tables<"orders">, "id" | "order_number" | "status" | "total_cents" | "notes" | "created_at"> & {
  order_items: OrderLine[];
};

export async function listOrders(sessionId: string): Promise<TableOrder[]> {
  const { data } = await createAdminClient()
    .from("orders")
    .select("id, order_number, status, total_cents, notes, created_at, order_items(id, item_name_snapshot, unit_price_cents, quantity, notes)")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .throwOnError();
  return data;
}

export type PlaceOrderResult =
  | { ok: true; order: { id: string; order_number: number; total_cents: number } }
  | { ok: false; reason: "session_closed" | "empty_cart" | "dish_unavailable" | "direct_ordering_disabled"; dish?: string };

export async function placeOrder(sessionId: string, notes?: string): Promise<PlaceOrderResult> {
  const { data, error } = await createAdminClient().rpc("place_order", { p_session_id: sessionId, p_notes: notes });
  if (error) {
    const [reason, dish] = error.message.split(":");
    if (reason === "session_closed" || reason === "empty_cart" || reason === "dish_unavailable" || reason === "direct_ordering_disabled") {
      return { ok: false, reason, dish };
    }
    throw error;
  }
  return { ok: true, order: data[0] };
}
