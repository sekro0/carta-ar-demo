import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/types/database";

// Consultas de consola: corren en el navegador con la sesión del personal, así RLS aplica el rol.
type Db = SupabaseClient<Database>;

export type FloorTable = Pick<Tables<"tables">, "id" | "code" | "label" | "zone" | "seats" | "active_session_id">;
export type FloorSession = Pick<Tables<"table_sessions">, "id" | "table_id" | "pin_code" | "opened_at">;
export type FloorCall = Pick<Tables<"service_calls">, "id" | "table_id" | "call_type" | "status" | "created_at" | "acknowledged_at">;
export type FloorOrder = Pick<
  Tables<"orders">,
  "id" | "order_number" | "session_id" | "table_id" | "status" | "total_cents" | "created_at" | "updated_at"
> & { order_items: Pick<Tables<"order_items">, "quantity">[] };

export type Floor = {
  pinRequired: boolean;
  currency: string;
  tables: FloorTable[];
  sessions: FloorSession[];
  calls: FloorCall[];
  orders: FloorOrder[];
};

export async function loadFloor(db: Db): Promise<Floor> {
  const [venue, tables, sessions, calls] = await Promise.all([
    db.from("venue_settings").select("require_table_pin, currency_symbol").limit(1).single().throwOnError(),
    db.from("tables").select("id, code, label, zone, seats, active_session_id").order("sort_order").throwOnError(),
    db.from("table_sessions").select("id, table_id, pin_code, opened_at").eq("status", "open").throwOnError(),
    db
      .from("service_calls")
      .select("id, table_id, call_type, status, created_at, acknowledged_at")
      .in("status", ["pending", "acknowledged"])
      .order("created_at")
      .throwOnError(),
  ]);
  const sessionIds = sessions.data.map((s) => s.id);
  const orders = sessionIds.length
    ? (
        await db
          .from("orders")
          .select("id, order_number, session_id, table_id, status, total_cents, created_at, updated_at, order_items(quantity)")
          .in("session_id", sessionIds)
          .order("created_at")
          .throwOnError()
      ).data
    : [];

  return {
    pinRequired: venue.data.require_table_pin,
    currency: venue.data.currency_symbol,
    tables: tables.data,
    sessions: sessions.data,
    calls: calls.data,
    orders,
  };
}

export type KitchenOrder = Pick<Tables<"orders">, "id" | "order_number" | "status" | "notes" | "created_at"> & {
  tables: Pick<Tables<"tables">, "label" | "zone">;
  order_items: Pick<Tables<"order_items">, "id" | "item_name_snapshot" | "quantity" | "notes">[];
};

export async function loadKitchen(db: Db): Promise<KitchenOrder[]> {
  const { data } = await db
    .from("orders")
    .select(
      "id, order_number, status, notes, created_at, tables!orders_table_id_fkey(label, zone), order_items(id, item_name_snapshot, quantity, notes)",
    )
    .in("status", ["pending", "preparing"])
    .order("created_at")
    .throwOnError();
  return data;
}

/** Transición condicional: si otro dispositivo ya la movió, no retrocede el estado. */
export async function advanceOrder(db: Db, id: string, from: string, to: "preparing" | "ready" | "delivered") {
  const { data } = await db.from("orders").update({ status: to }).eq("id", id).eq("status", from).select("id").throwOnError();
  return data.length > 0;
}

// acknowledged_at / resolved_at los fija un trigger con la hora de la base (migración 006).
export async function acknowledgeCall(db: Db, id: string) {
  await db
    .from("service_calls")
    .update({ status: "acknowledged" })
    .eq("id", id)
    .eq("status", "pending")
    .throwOnError();
}

export async function resolveCall(db: Db, id: string) {
  await db
    .from("service_calls")
    .update({ status: "resolved" })
    .eq("id", id)
    .in("status", ["pending", "acknowledged"])
    .throwOnError();
}

export async function openTable(db: Db, tableId: string) {
  const { data } = await db.rpc("open_table", { p_table_id: tableId }).throwOnError();
  return data[0];
}

export async function closeTable(db: Db, tableId: string) {
  await db.rpc("close_table", { p_table_id: tableId }).throwOnError();
}
