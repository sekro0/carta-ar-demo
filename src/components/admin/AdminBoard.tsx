"use client";

import { useCallback, useState } from "react";
import { ConsoleHeader } from "@/components/console/ConsoleHeader";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { useLiveData } from "@/components/console/hooks";
import { adminErrorMessage, loadAdmin } from "@/lib/db/admin";
import type { StaffRole } from "@/lib/db/staff";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { MenuTab } from "./MenuTab";
import { TablesTab } from "./TablesTab";
import { IdentityTab } from "./IdentityTab";

export type Run = (action: (db: ReturnType<typeof createClient>) => Promise<unknown>, success?: string) => Promise<boolean>;

const TABS = [
  { id: "menu", label: "Carta y assets 3D" },
  { id: "tables", label: "Mesas y QR" },
  { id: "identity", label: "Identidad y demo" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function AdminBoard({ staff }: { staff: { display_name: string; role: StaffRole } }) {
  const { data, error, connected, refetch } = useLiveData("admin", ["menu_items", "categories", "tables", "venue_settings"], loadAdmin);
  const [tab, setTab] = useState<TabId>("menu");
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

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
      <div className="print:hidden">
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
              onClick={() => setTab(t.id)}
              className={cn(
                "h-14 shrink-0 border-b-2 px-5 text-sm font-semibold transition-colors duration-150",
                tab === t.id ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {notice && (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={cn(
              "border-b px-5 py-3 text-sm",
              notice.kind === "error"
                ? "border-status-urgent bg-status-urgent/10 text-status-urgent-ink"
                : "border-status-ok bg-status-ok/10 text-status-ok-ink",
            )}
          >
            {notice.text}
          </p>
        )}
      </div>
      <main id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex-1">
        {tab === "menu" && <MenuTab data={data} run={run} />}
        {tab === "tables" && <TablesTab data={data} run={run} />}
        {tab === "identity" && <IdentityTab key={data.venue.id} data={data} run={run} />}
      </main>
    </>
  );
}
