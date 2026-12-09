import "server-only";
import { createClient } from "@/lib/supabase/server";
import { dimensionsSchema, type DishDimensions } from "@/lib/validators/menu";
import type { Tables } from "@/types/database";

export type Dish = Omit<Tables<"menu_items">, "dimensions_cm"> & { dimensions_cm: DishDimensions | null };

export type TableMenu = {
  venue: Pick<Tables<"venue_settings">, "venue_name" | "venue_subtitle" | "accent_color" | "currency_symbol">;
  table: { code: string; label: string; zone: string; isOpen: boolean };
  categories: Pick<Tables<"categories">, "id" | "name">[];
  dishes: Dish[];
};

export async function getTableMenu(code: string): Promise<TableMenu | null> {
  const supabase = await createClient();
  const [venue, table, categories, items] = await Promise.all([
    supabase.from("venue_settings").select("venue_name, venue_subtitle, accent_color, currency_symbol").limit(1).single().throwOnError(),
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
    },
    categories: categories.data,
    dishes: items.data.map((item) => {
      const dims = dimensionsSchema.safeParse(item.dimensions_cm);
      return { ...item, dimensions_cm: dims.success ? dims.data : null };
    }),
  };
}
