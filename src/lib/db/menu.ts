import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type Dish = Tables<"menu_items">;

export type TableMenu = {
  venue: Pick<Tables<"venue_settings">, "venue_name" | "venue_subtitle" | "accent_color" | "currency_symbol" | "require_table_pin" | "service_mode">;
  table: { code: string; label: string; zone: string; isOpen: boolean; activeSessionId: string | null };
  categories: Pick<Tables<"categories">, "id" | "name">[];
  dishes: Dish[];
};

export async function getTableMenu(code: string): Promise<TableMenu | null> {
  const supabase = await createClient();
  const [venue, table, categories, items] = await Promise.all([
    supabase.from("venue_settings").select("venue_name, venue_subtitle, accent_color, currency_symbol, require_table_pin, service_mode").limit(1).single().throwOnError(),
    supabase.from("tables").select("code, label, zone, active_session_id").eq("code", code.toUpperCase()).maybeSingle().throwOnError(),
    supabase.from("categories").select("id, name").eq("is_active", true).order("sort_order").throwOnError(),
    supabase.from("menu_items").select("*").order("sort_order").throwOnError(),
  ]);

  if (!table.data) return null;

  return {
    venue: venue.data,
    table: {
      code: table.data.code,
      label: table.data.label,
      zone: table.data.zone,
      isOpen: table.data.active_session_id !== null,
      activeSessionId: table.data.active_session_id,
    },
    categories: categories.data,
    dishes: items.data,
  };
}
