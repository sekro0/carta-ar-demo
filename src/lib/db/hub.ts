import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { serviceModeOf } from "@/lib/validators/admin";

export type HubStatus = {
  venueName: string;
  venueSubtitle: string;
  assisted: boolean;
  tables: number;
  openTables: number;
  activeCalls: number;
  ordersInProgress: number;
};

// shortcut: los conteos usan las lecturas de anon; un usuario cocina logueado ve 0 llamados (RLS). Pasar a RPC si molesta.
export async function loadHub(db: SupabaseClient<Database>): Promise<HubStatus> {
  const [venue, tables, calls, orders] = await Promise.all([
    db.from("venue_settings").select("venue_name, venue_subtitle, service_mode").limit(1).single().throwOnError(),
    db.from("tables").select("active_session_id").throwOnError(),
    db.from("service_calls").select("id", { count: "exact", head: true }).in("status", ["pending", "acknowledged"]).throwOnError(),
    db.from("orders").select("id", { count: "exact", head: true }).in("status", ["pending", "preparing", "ready"]).throwOnError(),
  ]);
  return {
    venueName: venue.data.venue_name,
    venueSubtitle: venue.data.venue_subtitle,
    assisted: serviceModeOf(venue.data.service_mode) === "assisted",
    tables: tables.data.length,
    openTables: tables.data.filter((t) => t.active_session_id).length,
    activeCalls: calls.count ?? 0,
    ordersInProgress: orders.count ?? 0,
  };
}
