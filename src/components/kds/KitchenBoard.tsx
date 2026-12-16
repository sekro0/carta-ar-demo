"use client";

import { useState } from "react";
import { Flame, Info, PackageCheck } from "lucide-react";
import { ConsoleHeader } from "@/components/console/ConsoleHeader";
import { useAlertSound, useLiveData, useNow } from "@/components/console/hooks";
import { SLA_BORDER, SLA_TEXT, elapsedSeconds, formatElapsed, slaLevel } from "@/components/console/sla";
import { advanceOrder, loadAssisted, loadKitchen, type KitchenOrder } from "@/lib/db/floor";
import type { StaffRole } from "@/lib/db/staff";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const NEXT = {
  pending: { to: "preparing", label: "Iniciar preparación", icon: Flame },
  preparing: { to: "ready", label: "Marcar listo para retirar", icon: PackageCheck },
} as const;

export function KitchenBoard({ staff }: { staff: { display_name: string; role: StaffRole } }) {
  const sound = useAlertSound();
  const now = useNow();
  const { data, error, connected, refetch } = useLiveData(
    "kitchen",
    ["orders", "order_items"],
    loadKitchen,
    (table, payload) => {
      if (table === "orders" && payload.eventType === "INSERT") sound.playCall();
    },
  );
  const { data: assisted } = useLiveData("kitchen-mode", ["venue_settings"], loadAssisted);
  const [failure, setFailure] = useState<string | null>(null);

  const advance = async (order: KitchenOrder) => {
    const step = NEXT[order.status as keyof typeof NEXT];
    if (!step) return;
    try {
      const moved = await advanceOrder(createClient(), order.id, order.status, step.to);
      setFailure(moved ? null : `La comanda Nº ${order.order_number} ya fue actualizada desde otra pantalla.`);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "No se pudo actualizar la comanda");
    } finally {
      void refetch();
    }
  };

  return (
    <>
      <ConsoleHeader staff={staff} sound={sound} connected={connected} />
      {assisted && (
        <p data-testid="kds-assisted" className="flex items-center gap-2.5 border-b border-border bg-card px-5 py-3 text-sm text-muted-foreground">
          <Info aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
          Modo Salón Asistido activo — los pedidos los toma el mozo en mesa. Podés habilitar pedidos directos desde /admin.
        </p>
      )}
      {failure && (
        <p role="alert" className="border-b border-status-urgent bg-status-urgent/10 px-5 py-3 text-sm text-status-urgent-ink">
          {failure}
        </p>
      )}
      <main className="flex-1 p-5">
        <h1 className="flex items-baseline gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Comandas en curso
          <span className="font-mono text-base text-foreground tnum">{data?.length ?? 0}</span>
        </h1>
        {error && !data ? (
          <p className="mt-6 text-sm text-status-urgent-ink">{error}</p>
        ) : !data ? (
          <div className="mt-5 grid animate-pulse gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-72 bg-card" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <p className="mt-6 border border-dashed border-border px-5 py-10 text-center text-muted-foreground">
            Sin comandas pendientes. Las nuevas aparecen acá al instante.
          </p>
        ) : (
          <ol className="mt-5 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {data.map((order) => (
              <OrderTicket key={order.id} order={order} now={now} onAdvance={advance} />
            ))}
          </ol>
        )}
      </main>
    </>
  );
}

function OrderTicket({
  order,
  now,
  onAdvance,
}: {
  order: KitchenOrder;
  now: number | null;
  onAdvance: (o: KitchenOrder) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const seconds = now === null ? 0 : elapsedSeconds(order.created_at, now);
  const level = slaLevel(seconds);
  const step = NEXT[order.status as keyof typeof NEXT];
  const preparing = order.status === "preparing";

  return (
    <li
      data-testid="kds-order"
      data-number={order.order_number}
      className={cn("flex flex-col border border-l-4 border-border bg-card", SLA_BORDER[level])}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border p-4">
        <div>
          <p className="font-mono text-3xl font-semibold tnum">Nº {order.order_number}</p>
          <p className="mt-1 text-sm">
            <span className="font-semibold">{order.tables.label}</span>
            <span className="text-muted-foreground"> · {order.tables.zone}</span>
          </p>
        </div>
        <div className="text-right">
          <p className={cn("font-mono text-3xl font-semibold tnum", now === null ? "text-muted-foreground" : SLA_TEXT[level])}>
            {now === null ? "--:--" : formatElapsed(seconds)}
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]",
              preparing ? "text-status-warn" : "text-muted-foreground",
            )}
          >
            {preparing ? "En preparación" : "Nueva"}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-border px-4">
        {order.order_items.map((item) => (
          <li key={item.id} className="grid grid-cols-[2.5rem_1fr] gap-2 py-3">
            <span className="font-mono text-xl font-semibold tnum">{item.quantity}</span>
            <span>
              <span className="text-lg leading-snug">{item.item_name_snapshot}</span>
              {item.notes && (
                <span className="mt-1 block border-l-2 border-status-warn pl-2 text-sm font-medium text-status-warn">
                  {item.notes}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {order.notes && <p className="mx-4 mb-3 border-l-2 border-status-warn pl-2 text-sm text-status-warn">{order.notes}</p>}

      {step && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onAdvance(order);
            setBusy(false);
          }}
          className={cn(
            "mt-auto flex h-16 items-center justify-center gap-2.5 text-base font-semibold transition-transform active:scale-[0.99] disabled:opacity-50",
            preparing ? "bg-status-ok text-on-status" : "bg-foreground text-background",
          )}
        >
          <step.icon aria-hidden strokeWidth={1.5} className="size-5" />
          {step.label}
        </button>
      )}
    </li>
  );
}
