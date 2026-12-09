"use client";

import { useMemo, useState } from "react";
import { BellRing, CheckCheck, Footprints, Lock, PackageCheck, Unlock } from "lucide-react";
import { ConsoleHeader } from "@/components/console/ConsoleHeader";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { useAlertSound, useLiveData, useNow } from "@/components/console/hooks";
import { SLA_BORDER, SLA_TEXT, elapsedSeconds, formatElapsed, slaLevel } from "@/components/console/sla";
import { CALL_LABEL } from "@/components/menu/labels";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  acknowledgeCall,
  advanceOrder,
  closeTable,
  loadFloor,
  openTable,
  resolveCall,
  type Floor,
  type FloorCall,
  type FloorOrder,
  type FloorTable,
} from "@/lib/db/floor";
import type { StaffRole } from "@/lib/db/staff";
import type { CallType } from "@/lib/validators/session";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Staff = { display_name: string; role: StaffRole };
type TableState = "Libre" | "Ocupada" | "Llamando" | "Pedido listo";

const STATE_STYLE: Record<TableState, string> = {
  Libre: "text-muted-foreground border-border",
  Ocupada: "text-foreground border-foreground/40",
  Llamando: "text-status-warn border-status-warn",
  "Pedido listo": "text-status-ok-ink border-status-ok",
};

export function StaffBoard({ staff }: { staff: Staff }) {
  const sound = useAlertSound();
  const now = useNow();
  const { data, error, connected, refetch } = useLiveData(
    "staff-floor",
    ["tables", "table_sessions", "service_calls", "orders"],
    loadFloor,
    (table, payload) => {
      if (table === "service_calls" && payload.eventType === "INSERT") sound.playCall();
      if (
        table === "orders" &&
        payload.eventType === "UPDATE" &&
        payload.new.status === "ready" &&
        payload.old.status !== "ready"
      ) {
        sound.playReady();
      }
    },
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [closing, setClosing] = useState<FloorTable | null>(null);

  const run = async (action: (db: ReturnType<typeof createClient>) => Promise<unknown>) => {
    try {
      await action(createClient());
      setFailure(null);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "No se pudo completar la acción");
    } finally {
      void refetch();
    }
  };

  if (!data) {
    return error ? <LoadError message={error} retry={refetch} /> : <BoardSkeleton />;
  }

  return (
    <>
      <ConsoleHeader staff={staff} sound={sound} connected={connected} />
      {failure && (
        <p role="alert" className="border-b border-status-urgent bg-status-urgent/10 px-5 py-3 text-sm text-status-urgent-ink">
          {failure}
        </p>
      )}
      <Board data={data} now={now} run={run} onClose={setClosing} />
      <CloseTableDialog
        table={closing}
        data={data}
        onCancel={() => setClosing(null)}
        onConfirm={async (t) => {
          setClosing(null);
          await run((db) => closeTable(db, t.id));
        }}
      />
    </>
  );
}

type RunFn = (action: (db: ReturnType<typeof createClient>) => Promise<unknown>) => Promise<void>;

function Board({
  data,
  now,
  run,
  onClose,
}: {
  data: Floor;
  now: number | null;
  run: RunFn;
  onClose: (t: FloorTable) => void;
}) {
  const tablesById = useMemo(() => new Map(data.tables.map((t) => [t.id, t])), [data.tables]);
  const ready = data.orders.filter((o) => o.status === "ready").sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  const zones = useMemo(() => {
    const map = new Map<string, FloorTable[]>();
    for (const t of data.tables) map.set(t.zone, [...(map.get(t.zone) ?? []), t]);
    return [...map];
  }, [data.tables]);

  return (
    <main className="grid flex-1 lg:grid-cols-[minmax(360px,420px)_1fr]">
      <aside className="border-border lg:border-r">
        <Section title="Llamados activos" count={data.calls.length} icon={BellRing}>
          {data.calls.length === 0 ? (
            <Empty text="Sin llamados pendientes." />
          ) : (
            data.calls.map((c) => (
              <CallCard key={c.id} call={c} table={tablesById.get(c.table_id)} now={now} run={run} />
            ))
          )}
        </Section>
        <Section title="Listos para retirar" count={ready.length} icon={PackageCheck}>
          {ready.length === 0 ? (
            <Empty text="Nada para retirar de cocina." />
          ) : (
            ready.map((o) => (
              <ReadyCard key={o.id} order={o} table={tablesById.get(o.table_id)} now={now} run={run} />
            ))
          )}
        </Section>
      </aside>

      <section aria-labelledby="tables-title" className="p-5">
        <h2 id="tables-title" className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Mesas
        </h2>
        {zones.map(([zone, tables]) => (
          <div key={zone} className="mt-5">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{zone}</h3>
            <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {tables.map((t) => (
                <TableTile key={t.id} table={t} data={data} now={now} run={run} onClose={onClose} />
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}

function Section({
  title,
  count,
  icon: Icon,
  children,
}: {
  title: string;
  count: number;
  icon: typeof BellRing;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-border p-5">
      <h2 className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Icon aria-hidden strokeWidth={1.5} className="size-4" />
        {title}
        <span className="ml-auto font-mono text-base text-foreground tnum">{count}</span>
      </h2>
      <ul className="mt-4 grid gap-3">{children}</ul>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <li className="border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">{text}</li>;
}

function Timer({ since, now, className }: { since: string; now: number | null; className?: string }) {
  if (now === null) return <span className={cn("font-mono tnum text-muted-foreground", className)}>--:--</span>;
  const s = elapsedSeconds(since, now);
  return (
    <span data-testid="sla-timer" data-level={slaLevel(s)} className={cn("font-mono tnum", SLA_TEXT[slaLevel(s)], className)}>
      {formatElapsed(s)}
    </span>
  );
}

function CallCard({ call, table, now, run }: { call: FloorCall; table?: FloorTable; now: number | null; run: RunFn }) {
  const [busy, setBusy] = useState(false);
  const level = now === null ? "ok" : slaLevel(elapsedSeconds(call.created_at, now));
  const act = async (fn: Parameters<RunFn>[0]) => {
    setBusy(true);
    await run(fn);
    setBusy(false);
  };

  return (
    <li
      data-testid="call-card"
      data-table={table?.code}
      className={cn("border border-l-4 border-border bg-card p-4", SLA_BORDER[level])}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xl font-semibold tnum">{table?.code ?? "—"}</p>
          <p className="text-xs text-muted-foreground">
            {table?.label} · {table?.zone}
          </p>
        </div>
        <Timer since={call.created_at} now={now} className="text-3xl font-semibold" />
      </div>
      <p className="mt-3 text-lg font-medium">{CALL_LABEL[call.call_type as CallType] ?? call.call_type}</p>
      <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        {call.status === "acknowledged" ? "En camino" : "Sin atender"}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy || call.status === "acknowledged"}
          onClick={() => act((db) => acknowledgeCall(db, call.id))}
          className="flex h-12 items-center justify-center gap-2 bg-foreground text-sm font-semibold text-background active:scale-[0.98] disabled:bg-muted disabled:text-muted-foreground"
        >
          <Footprints aria-hidden strokeWidth={1.5} className="size-[18px]" />
          Voy
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => act((db) => resolveCall(db, call.id))}
          className="flex h-12 items-center justify-center gap-2 border border-border text-sm font-semibold active:scale-[0.98] disabled:opacity-50"
        >
          <CheckCheck aria-hidden strokeWidth={1.5} className="size-[18px]" />
          Resuelto
        </button>
      </div>
    </li>
  );
}

function ReadyCard({ order, table, now, run }: { order: FloorOrder; table?: FloorTable; now: number | null; run: RunFn }) {
  const [busy, setBusy] = useState(false);
  const items = order.order_items.reduce((n, i) => n + i.quantity, 0);
  return (
    <li data-testid="ready-order" className="flex items-center gap-4 border border-l-4 border-border border-l-status-ok bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-3">
          <span className="font-mono text-2xl font-semibold tnum">{table?.code}</span>
          <span className="font-mono text-sm text-muted-foreground tnum">Nº {order.order_number}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {items} {items === 1 ? "ítem" : "ítems"} · listo hace <Timer since={order.updated_at} now={now} />
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await run((db) => advanceOrder(db, order.id, "ready", "delivered"));
          setBusy(false);
        }}
        className="h-12 shrink-0 bg-status-ok px-5 text-sm font-semibold text-on-status active:scale-[0.98] disabled:opacity-50"
      >
        Entregado
      </button>
    </li>
  );
}

function tableState(table: FloorTable, data: Floor): TableState {
  if (!table.active_session_id) return "Libre";
  if (data.calls.some((c) => c.table_id === table.id)) return "Llamando";
  if (data.orders.some((o) => o.table_id === table.id && o.status === "ready")) return "Pedido listo";
  return "Ocupada";
}

const consumed = (orders: FloorOrder[]) =>
  orders.filter((o) => o.status !== "cancelled").reduce((n, o) => n + o.total_cents, 0);

function TableTile({
  table,
  data,
  now,
  run,
  onClose,
}: {
  table: FloorTable;
  data: Floor;
  now: number | null;
  run: RunFn;
  onClose: (t: FloorTable) => void;
}) {
  const [busy, setBusy] = useState(false);
  const state = tableState(table, data);
  const session = data.sessions.find((s) => s.id === table.active_session_id);
  const orders = data.orders.filter((o) => o.session_id === table.active_session_id);

  return (
    <li
      data-testid={`table-${table.code}`}
      data-state={state}
      className="flex min-h-44 flex-col border border-border bg-card p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-2xl font-semibold tnum">{table.code}</p>
          <p className="text-xs text-muted-foreground">
            {table.label} · {table.seats} pax
          </p>
        </div>
        <span
          className={cn(
            "border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
            STATE_STYLE[state],
          )}
        >
          {state}
        </span>
      </div>

      {session && (
        <dl className="mt-3 grid grid-cols-2 gap-y-1 font-mono text-xs tnum">
          <dt className="text-muted-foreground">Abierta</dt>
          <dd className="text-right">
            <Timer since={session.opened_at} now={now} className="text-foreground" />
          </dd>
          <dt className="text-muted-foreground">Consumo</dt>
          <dd className="text-right">{formatPrice(consumed(orders), data.currency)}</dd>
          {data.pinRequired && (
            <>
              <dt className="text-muted-foreground">PIN</dt>
              <dd data-testid="table-pin" className="text-right text-base font-semibold tracking-[0.3em]">
                {session.pin_code}
              </dd>
            </>
          )}
        </dl>
      )}

      <div className="mt-auto pt-4">
        {session ? (
          <button
            type="button"
            onClick={() => onClose(table)}
            className="flex h-12 w-full items-center justify-center gap-2 border border-border text-sm font-semibold active:scale-[0.98]"
          >
            <Lock aria-hidden strokeWidth={1.5} className="size-4" />
            Cerrar mesa
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await run((db) => openTable(db, table.id));
              setBusy(false);
            }}
            className="flex h-12 w-full items-center justify-center gap-2 bg-foreground text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-50"
          >
            <Unlock aria-hidden strokeWidth={1.5} className="size-4" />
            Abrir mesa
          </button>
        )}
      </div>
    </li>
  );
}

function CloseTableDialog({
  table,
  data,
  onCancel,
  onConfirm,
}: {
  table: FloorTable | null;
  data: Floor;
  onCancel: () => void;
  onConfirm: (t: FloorTable) => Promise<void>;
}) {
  const orders = table ? data.orders.filter((o) => o.session_id === table.active_session_id) : [];
  const live = orders.filter((o) => o.status !== "cancelled");
  const pending = live.filter((o) => o.status !== "delivered").length;
  const calls = table ? data.calls.filter((c) => c.table_id === table.id).length : 0;

  return (
    <Dialog open={table !== null} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="theme-console max-w-md gap-0 border border-border bg-card p-0 text-foreground sm:max-w-md">
        {table && (
          <>
            <div className="border-b border-border p-5">
              <DialogTitle className="font-sans text-xl font-semibold">Cerrar {table.label}</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                Los celulares de la mesa quedan en solo lectura al instante.
              </DialogDescription>
            </div>
            <dl className="grid grid-cols-2 gap-y-3 p-5 text-sm">
              <dt className="text-muted-foreground">Comandas</dt>
              <dd className="text-right font-mono tnum">{live.length}</dd>
              <dt className="text-muted-foreground">Total consumido</dt>
              <dd data-testid="close-total" className="text-right font-mono text-2xl font-semibold tnum">
                {formatPrice(consumed(orders), data.currency)}
              </dd>
            </dl>
            {(pending > 0 || calls > 0) && (
              <p className="mx-5 mb-5 border-l-4 border-status-warn bg-status-warn/10 px-3 py-2 text-sm text-status-warn">
                {pending > 0 && `${pending} ${pending === 1 ? "comanda sin entregar" : "comandas sin entregar"}. `}
                {calls > 0 && "Los llamados abiertos se marcan como resueltos."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 border-t border-border p-5">
              <button type="button" onClick={onCancel} className="h-12 border border-border text-sm font-semibold">
                Volver
              </button>
              <button
                type="button"
                onClick={() => onConfirm(table)}
                className="h-12 bg-status-urgent text-sm font-semibold text-white active:scale-[0.98]"
              >
                Confirmar cierre
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <main className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-4 px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-status-urgent-ink">Sin datos</p>
      <h1 className="text-2xl font-semibold">No se pudo cargar el salón</h1>
      <p className="font-mono text-xs text-muted-foreground">{message}</p>
      <button type="button" onClick={retry} className="h-12 w-fit border border-border px-5 text-sm">
        Reintentar
      </button>
    </main>
  );
}
