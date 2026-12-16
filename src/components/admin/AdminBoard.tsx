"use client";

import { useCallback, useEffect, useState } from "react";
import { LayoutGrid, Palette, QrCode, UtensilsCrossed, X } from "lucide-react";
import { ConsoleHeader } from "@/components/console/ConsoleHeader";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { useLiveData } from "@/components/console/hooks";
import { adminErrorMessage, loadAdmin } from "@/lib/db/admin";
import type { StaffRole } from "@/lib/db/staff";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { MenuTab, type MenuStart } from "./MenuTab";
import { TablesTab } from "./TablesTab";
import { IdentityTab } from "./IdentityTab";
import { OverviewTab } from "./OverviewTab";

export type Run = (action: (db: ReturnType<typeof createClient>) => Promise<unknown>, success?: string) => Promise<boolean>;

const TABS = [
  { id: "overview", label: "Resumen", icon: LayoutGrid },
  { id: "menu", label: "Carta", icon: UtensilsCrossed },
  { id: "tables", label: "Mesas y QR", icon: QrCode },
  { id: "identity", label: "Identidad y demo", icon: Palette },
] as const;
export type TabId = (typeof TABS)[number]["id"];
const isTab = (v: string): v is TabId => TABS.some((t) => t.id === v);

export function AdminBoard({ staff }: { staff: { display_name: string; role: StaffRole } }) {
  const { data, error, connected, refetch } = useLiveData(
    "admin",
    ["menu_items", "categories", "tables", "venue_settings", "orders"],
    loadAdmin,
  );
  // La pestaña vive en el hash: recargar o compartir el link vuelve al mismo lugar.
  // Sin desajuste de hidratación: el servidor siempre pinta el skeleton (data null).
  const [tab, setTab] = useState<TabId>(() => {
    const hash = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    return isTab(hash) ? hash : "overview";
  });
  const [menuStart, setMenuStart] = useState<MenuStart>({ filter: "all" });
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const go = useCallback((next: TabId, start?: MenuStart) => {
    if (start) setMenuStart(start);
    setTab(next);
    history.replaceState(null, "", `#${next}`);
    window.scrollTo({ top: 0 });
  }, []);

  // Los avisos de éxito se van solos; los errores quedan hasta cerrarlos.
  useEffect(() => {
    if (notice?.kind !== "ok") return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const run: Run = useCallback(
    async (action, success) => {
      try {
        await action(createClient());
        setNotice(success ? { kind: "ok", text: success } : null);
        return true;
      } catch (e) {
        setNotice({ kind: "error", text: adminErrorMessage(e) });
        return false;
      } finally {
        void refetch();
      }
    },
    [refetch],
  );

  if (!data) {
    return error ? (
      <main className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-4 px-6">
        <h1 className="text-2xl font-semibold">No se pudo cargar el panel</h1>
        <p className="font-mono text-xs text-muted-foreground">{error}</p>
        <button type="button" onClick={() => void refetch()} className="h-12 w-fit border border-border px-5 text-sm">
          Reintentar
        </button>
      </main>
    ) : (
      <BoardSkeleton />
    );
  }

  return (
    <>
      <div className="sticky top-0 z-20 bg-background print:hidden">
        <ConsoleHeader staff={staff} connected={connected} />
        <div role="tablist" aria-label="Secciones del panel" className="flex overflow-x-auto border-b border-border">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => go(t.id, t.id === "menu" ? { filter: "all" } : undefined)}
              className={cn(
                "flex h-14 shrink-0 items-center gap-2 border-b-2 px-5 text-sm font-semibold transition-colors duration-150",
                tab === t.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <t.icon aria-hidden strokeWidth={1.5} className="size-4" />
              {t.label}
            </button>
          ))}
        </div>
        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            className={cn(
              "flex items-center gap-3 border-b px-5 text-sm",
              notice.kind === "error"
                ? "border-status-urgent bg-status-urgent/10 text-status-urgent-ink"
                : "border-status-ok bg-status-ok/10 text-status-ok-ink",
            )}
          >
            <p className="flex-1 py-3">{notice.text}</p>
            <button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)} className="grid size-11 shrink-0 place-items-center">
              <X aria-hidden strokeWidth={1.5} className="size-4" />
            </button>
          </div>
        )}
      </div>
      <main id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex-1">
        {tab === "overview" && <OverviewTab data={data} go={go} />}
        {tab === "menu" && <MenuTab key={JSON.stringify(menuStart)} data={data} run={run} start={menuStart} />}
        {tab === "tables" && <TablesTab data={data} run={run} />}
        {tab === "identity" && <IdentityTab key={`${data.venue.id}:${data.venue.service_mode}`} data={data} run={run} />}
      </main>
    </>
  );
}
