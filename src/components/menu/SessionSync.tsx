"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { CartItem } from "@/lib/db/cart";
import { readStoredAlias, useTableSession } from "@/stores/table-session";

/** Sin UI: auto-join, Realtime del carrito y de la mesa, y resync al volver a la pestaña. */
export function SessionSync() {
  const tableCode = useTableSession((s) => s.tableCode);
  const isOpen = useTableSession((s) => s.isOpen);
  const pinRequired = useTableSession((s) => s.pinRequired);
  const sessionId = useTableSession((s) => s.sessionId);
  const { set, upsert, remove, lose, join, refresh } = useTableSession((s) => s);

  useEffect(() => {
    const alias = readStoredAlias(tableCode);
    if (alias) set({ alias });
  }, [tableCode, set]);

  useEffect(() => {
    if (isOpen && !sessionId && !pinRequired) void join();
  }, [isOpen, sessionId, pinRequired, join]);

  // Apertura/cierre de la mesa desde /staff
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`table:${tableCode}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tables", filter: `code=eq.${tableCode}` },
        (payload) => {
          const active = (payload.new as { active_session_id: string | null }).active_session_id;
          if (active === null) lose(false);
          else if (active !== sessionId) lose(true);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [tableCode, sessionId, lose]);

  // Carrito compartido de la sesión
  useEffect(() => {
    if (!sessionId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`cart:${sessionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cart_items", filter: `session_id=eq.${sessionId}` },
        (payload) => {
          if (payload.eventType === "DELETE") remove((payload.old as { id: string }).id);
          else upsert(payload.new as CartItem);
        },
      )
      .subscribe((status) => {
        // Al (re)conectar, trae el estado completo por si se perdieron eventos.
        if (status === "SUBSCRIBED") void refresh();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sessionId, upsert, remove, refresh]);

  useEffect(() => {
    if (!sessionId) return;
    const resync = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("online", resync);
    return () => {
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("online", resync);
    };
  }, [sessionId, refresh]);

  return null;
}
