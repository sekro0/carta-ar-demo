"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import type { CartItem } from "@/lib/db/cart";
import type { ServiceCall } from "@/lib/db/calls";
import { readStoredAlias, useTableSession } from "@/stores/table-session";

/** Sin UI: auto-join, Realtime del carrito y de la mesa, y resync al volver a la pestaña. */
export function SessionSync() {
  const router = useRouter();
  const tableCode = useTableSession((s) => s.tableCode);
  const isOpen = useTableSession((s) => s.isOpen);
  const pinRequired = useTableSession((s) => s.pinRequired);
  const sessionId = useTableSession((s) => s.sessionId);
  const { set, upsert, remove, lose, join, refresh, refreshOrders, refreshCalls, setOrderStatus, upsertCall } =
    useTableSession((s) => s);

  useEffect(() => {
    const alias = readStoredAlias(tableCode);
    if (alias) set({ alias });
  }, [tableCode, set]);

  useEffect(() => {
    if (isOpen && !sessionId && !pinRequired) void join();
  }, [isOpen, sessionId, pinRequired, join]);

  // Carta e identidad editadas desde /admin: se vuelven a pedir al servidor (stock, precios, nombre, color)
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 150);
    };
    const channel = supabase.channel("menu");
    for (const table of ["menu_items", "categories", "venue_settings"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, reload);
    }
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [router]);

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

  // Carrito compartido, comandas y llamados de la sesión
  useEffect(() => {
    if (!sessionId) return;
    const supabase = createClient();
    const filter = `session_id=eq.${sessionId}`;
    const channel = supabase
      .channel(`session:${sessionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "cart_items", filter }, (payload) => {
        if (payload.eventType === "DELETE") remove((payload.old as { id: string }).id);
        else upsert(payload.new as CartItem);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter }, () => void refreshOrders())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter }, (payload) => {
        const order = payload.new as { id: string; status: string };
        setOrderStatus(order.id, order.status);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "service_calls", filter }, (payload) => {
        if (payload.eventType !== "DELETE") upsertCall(payload.new as ServiceCall);
      })
      .subscribe((status) => {
        // Al (re)conectar, trae el estado completo por si se perdieron eventos.
        if (status === "SUBSCRIBED") void Promise.all([refresh(), refreshOrders(), refreshCalls()]);
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sessionId, upsert, remove, refresh, refreshOrders, refreshCalls, setOrderStatus, upsertCall]);

  useEffect(() => {
    if (!sessionId) return;
    const resync = () =>
      document.visibilityState === "visible" && void Promise.all([refresh(), refreshOrders(), refreshCalls()]);
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("online", resync);
    return () => {
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("online", resync);
    };
  }, [sessionId, refresh, refreshOrders, refreshCalls]);

  return null;
}
