"use client";

import { useMemo, useState } from "react";
import {
  BellRing,
  CheckCheck,
  Footprints,
  LayoutList,
  Lock,
  Map as MapIcon,
  PackageCheck,
  Unlock,
} from "lucide-react";
import { ConsoleHeader } from "@/components/console/ConsoleHeader";
import { FloorPlan } from "@/components/console/FloorPlan";
import { BoardSkeleton } from "@/components/console/BoardSkeleton";
import { useAlertSound, useLiveData, useNow } from "@/components/console/hooks";
import {
  SLA_BORDER,
  SLA_TEXT,
  elapsedSeconds,
  formatElapsed,
  slaLevel,
} from "@/components/console/sla";
import { CALL_LABEL } from "@/components/menu/labels";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  acknowledgeCall,
  advanceOrder,
  closeTable,
  loadFloor,
  openTable,
  resolveCall,
  type Floor,
  type FloorCall,
  type FloorCartLine,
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

const MAP_STYLE: Record<TableState, string> = {
  Libre: "border-border",
  Ocupada: "border-foreground/70 bg-foreground/10",
  Llamando: "border-status-warn bg-status-warn/15",
  "Pedido listo": "border-status-ok bg-status-ok/15",
};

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
    ["tables", "table_sessions", "service_calls", "orders", "cart_items", "venue_settings"],
    loadFloor,
    (table, payload) => {
      if (table === "service_calls" && payload.eventType === "INSERT")
        sound.playCall();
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

  const run = async (
    action: (db: ReturnType<typeof createClient>) => Promise<unknown>,
  ) => {
    try {
      await action(createClient());
      setFailure(null);
    } catch (e) {
      setFailure(
        e instanceof Error ? e.message : "No se pudo completar la acción",
      );
    } finally {
      void refetch();
    }
  };

  if (!data) {
    return error ? (
      <LoadError message={error} retry={refetch} />
    ) : (
      <BoardSkeleton />
    );
  }

  return (
    <>
      <ConsoleHeader staff={staff} sound={sound} connected={connected} />
      {failure && (
        <p
          role="alert"
          className="border-b border-status-urgent bg-status-urgent/10 px-5 py-3 text-sm text-status-urgent-ink"
        >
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

type RunFn = (
  action: (db: ReturnType<typeof createClient>) => Promise<unknown>,
) => Promise<void>;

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
  const tablesById = useMemo(
    () => new Map(data.tables.map((t) => [t.id, t])),
    [data.tables],
  );
  const ready = data.orders
    .filter((o) => o.status === "ready")
    .sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  const zones = useMemo(() => {
    const map = new Map<string, FloorTable[]>();
    for (const t of data.tables)
      map.set(t.zone, [...(map.get(t.zone) ?? []), t]);
    return [...map];
  }, [data.tables]);
  const [view, setView] = useState<"Mapa" | "Lista">("Mapa");
  const [zone, setZone] = useState(zones[0]?.[0] ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const zoneTables = zones.find(([z]) => z === zone)?.[1] ?? [];
  const selected = data.tables.find((t) => t.id === selectedId) ?? null;

  return (
    <main className="grid flex-1 lg:grid-cols-[minmax(360px,420px)_minmax(0,1fr)]">
      <aside className="border-border lg:border-r">
        <Section
          title="Llamados activos"
          count={data.calls.length}
          icon={BellRing}
        >
          {data.calls.length === 0 ? (
            <Empty text="Sin llamados pendientes." />
          ) : (
            data.calls.map((c) => (
              <CallCard
                key={c.id}
                call={c}
                table={tablesById.get(c.table_id)}
                cart={data.cart.filter((l) => l.session_id === tablesById.get(c.table_id)?.active_session_id)}
                now={now}
                run={run}
              />
            ))
          )}
        </Section>
        {/* En salón asistido no hay comandas desde la mesa: la sección solo aparece si quedó alguna lista. */}
        {!(data.assisted && ready.length === 0) && (
          <Section
            title="Listos para retirar"
            count={ready.length}
            icon={PackageCheck}
          >
            {ready.length === 0 ? (
              <Empty text="Nada para retirar de cocina." />
            ) : (
              ready.map((o) => (
                <ReadyCard
                  key={o.id}
                  order={o}
                  table={tablesById.get(o.table_id)}
                  now={now}
                  run={run}
                />
              ))
            )}
          </Section>
        )}
      </aside>

      <section aria-labelledby="tables-title" className="min-w-0 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2
            id="tables-title"
            className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground"
          >
            Mesas
          </h2>
          <div
            role="radiogroup"
            aria-label="Vista de mesas"
            className="ml-auto flex border border-border"
          >
            {(["Mapa", "Lista"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "flex h-12 items-center gap-2 px-4 text-sm transition-colors duration-150",
                  view === v
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v === "Mapa" ? (
                  <MapIcon aria-hidden strokeWidth={1.5} className="size-4" />
                ) : (
                  <LayoutList
                    aria-hidden
                    strokeWidth={1.5}
                    className="size-4"
                  />
                )}
                {v}
              </button>
            ))}
          </div>
        </div>

        {view === "Mapa" ? (
          <div className="mt-4 grid gap-4">
            <div
              role="tablist"
              aria-label="Zonas"
              className="flex w-fit max-w-full overflow-x-auto border border-border"
            >
              {zones.map(([z, tables]) => {
                const alerts = tables.filter((t) =>
                  ["Llamando", "Pedido listo"].includes(tableState(t, data)),
                ).length;
                return (
                  <button
                    key={z}
                    type="button"
                    role="tab"
                    aria-selected={zone === z}
                    onClick={() => {
                      setZone(z);
                      setSelectedId(null);
                    }}
                    className={cn(
                      "flex h-12 shrink-0 items-center gap-2 px-4 text-sm transition-colors duration-150",
                      zone === z
                        ? "bg-card text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {z}
                    {alerts > 0 && (
                      <span className="grid size-5 place-items-center rounded-full bg-status-warn font-mono text-[11px] font-semibold text-on-status tnum">
                        {alerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
              <FloorPlan
                key={zone}
                zone={zone}
                tables={zoneTables}
                selectedId={selectedId}
                onSelect={setSelectedId}
                testId={(t) => `map-table-${t.code}`}
                label={(t) => `${t.label}: ${tableState(t, data)}`}
                look={(t) => {
                  const state = tableState(t, data);
                  const session = data.sessions.find(
                    (s) => s.id === t.active_session_id,
                  );
                  return {
                    state,
                    box: MAP_STYLE[state],
                    sub: session ? (
                      <Timer since={session.opened_at} now={now} />
                    ) : (
                      `${t.seats} lug.`
                    ),
                  };
                }}
                emptyText="Esta zona no tiene mesas."
                minWidth={720}
              />
              {selected ? (
                <ul className="grid max-w-md">
                  <TableTile
                    table={selected}
                    data={data}
                    now={now}
                    run={run}
                    onClose={onClose}
                  />
                </ul>
              ) : (
                <p className="max-w-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                  Tocá una mesa del mapa para abrirla, ver su PIN y consumo o
                  cerrarla.
                </p>
              )}
            </div>
            <ul
              className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"
              aria-label="Referencias"
            >
              {(Object.keys(MAP_STYLE) as TableState[]).map((st) => (
                <li key={st} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={cn(
                      "size-3 rounded-[2px] border-2",
                      MAP_STYLE[st],
                    )}
                  />
                  {st}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          zones.map(([z, tables]) => (
            <div key={z} className="mt-5">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                {z}
              </h3>
              <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {tables.map((t) => (
                  <TableTile
                    key={t.id}
                    table={t}
                    data={data}
                    now={now}
                    run={run}
                    onClose={onClose}
                  />
                ))}
              </ul>
            </div>
          ))
        )}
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
        <span className="ml-auto font-mono text-base text-foreground tnum">
          {count}
        </span>
      </h2>
      <ul className="mt-4 grid gap-3">{children}</ul>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <li className="border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
      {text}
    </li>
  );
}

function Timer({
  since,
  now,
  className,
}: {
  since: string;
  now: number | null;
  className?: string;
}) {
  if (now === null)
    return (
      <span className={cn("font-mono tnum text-muted-foreground", className)}>
        --:--
      </span>
    );
  const s = elapsedSeconds(since, now);
  return (
    <span
      data-testid="sla-timer"
      data-level={slaLevel(s)}
      className={cn("font-mono tnum", SLA_TEXT[slaLevel(s)], className)}
    >
      {formatElapsed(s)}
    </span>
  );
}

function CallCard({
  call,
  table,
  cart,
  now,
  run,
}: {
  call: FloorCall;
  table?: FloorTable;
  cart: FloorCartLine[];
  now: number | null;
  run: RunFn;
}) {
  const [busy, setBusy] = useState(false);
  const isReady = call.call_type === "ready_to_order";
  const level =
    now === null ? "ok" : slaLevel(elapsedSeconds(call.created_at, now));
  const act = async (fn: Parameters<RunFn>[0]) => {
    setBusy(true);
    await run(fn);
    setBusy(false);
  };

  return (
    <li
      data-testid="call-card"
      data-table={table?.code}
      data-type={call.call_type}
      className={cn(
        "border border-l-4 border-border bg-card p-4",
        isReady && "border-foreground/60",
        SLA_BORDER[level],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xl font-semibold tnum">
            {table?.code ?? "—"}
          </p>
          <p className="text-xs text-muted-foreground">
            {table?.label} · {table?.zone}
          </p>
        </div>
        <Timer
          since={call.created_at}
          now={now}
          className="text-3xl font-semibold"
        />
      </div>
      <p className={cn("mt-3 flex items-center gap-2 text-lg font-medium", isReady && "text-xl font-semibold")}>
        {CALL_LABEL[call.call_type as CallType] ?? call.call_type}
        {isReady && (
          <span className="border border-foreground px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">
            Prioridad
          </span>
        )}
      </p>
      <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        {call.status === "acknowledged" ? "En camino" : "Sin atender"}
      </p>
      {isReady && <PreSelection lines={cart} />}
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

function PreSelection({ lines }: { lines: FloorCartLine[] }) {
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  if (count === 0)
    return <p className="mt-2 text-xs text-muted-foreground">Sin pre-selección en la carta.</p>;
  return (
    <details data-testid="preselection" className="group mt-3 border border-border">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm [&::-webkit-details-marker]:hidden">
        <span>
          Pre-selección: <span className="font-mono tnum">{count}</span> {count === 1 ? "ítem" : "ítems"}
        </span>
        <span className="text-xs text-muted-foreground group-open:hidden">Ver selección</span>
        <span className="hidden text-xs text-muted-foreground group-open:inline">Ocultar</span>
      </summary>
      <ul className="divide-y divide-border border-t border-border">
        {lines.map((l) => (
          <li key={l.id} className="grid grid-cols-[auto_1fr] gap-x-3 px-3 py-2 text-sm">
            <span className="font-mono tnum">{l.quantity}×</span>
            <span>
              {l.menu_items.name}
              <span className="ml-2 text-xs text-muted-foreground">{l.added_by}</span>
              {l.notes && <span className="block text-xs italic text-muted-foreground">«{l.notes}»</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ReadyCard({
  order,
  table,
  now,
  run,
}: {
  order: FloorOrder;
  table?: FloorTable;
  now: number | null;
  run: RunFn;
}) {
  const [busy, setBusy] = useState(false);
  const items = order.order_items.reduce((n, i) => n + i.quantity, 0);
  return (
    <li
      data-testid="ready-order"
      className="flex items-center gap-4 border border-l-4 border-border border-l-status-ok bg-card p-4"
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-3">
          <span className="font-mono text-2xl font-semibold tnum">
            {table?.code}
          </span>
          <span className="font-mono text-sm text-muted-foreground tnum">
            Nº {order.order_number}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          {items} {items === 1 ? "ítem" : "ítems"} · listo hace{" "}
          <Timer since={order.updated_at} now={now} />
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
  if (data.orders.some((o) => o.table_id === table.id && o.status === "ready"))
    return "Pedido listo";
  return "Ocupada";
}

const consumed = (orders: FloorOrder[]) =>
  orders
    .filter((o) => o.status !== "cancelled")
    .reduce((n, o) => n + o.total_cents, 0);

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
  const orders = data.orders.filter(
    (o) => o.session_id === table.active_session_id,
  );
  const preCount = data.cart
    .filter((l) => l.session_id === table.active_session_id)
    .reduce((n, l) => n + l.quantity, 0);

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
            {table.label} · {table.seats} lugares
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
            <Timer
              since={session.opened_at}
              now={now}
              className="text-foreground"
            />
          </dd>
          {preCount > 0 && (
            <>
              <dt className="text-muted-foreground">Pre-selección</dt>
              <dd data-testid="table-preselection" className="text-right">
                {preCount} {preCount === 1 ? "ítem" : "ítems"}
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">Consumo</dt>
          <dd className="text-right">
            {formatPrice(consumed(orders), data.currency)}
          </dd>
          {data.pinRequired && (
            <>
              <dt className="text-muted-foreground">PIN</dt>
              <dd
                data-testid="table-pin"
                className="text-right text-base font-semibold tracking-[0.3em]"
              >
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
  const orders = table
    ? data.orders.filter((o) => o.session_id === table.active_session_id)
    : [];
  const live = orders.filter((o) => o.status !== "cancelled");
  const pending = live.filter((o) => o.status !== "delivered").length;
  const calls = table
    ? data.calls.filter((c) => c.table_id === table.id).length
    : 0;

  return (
    <Dialog open={table !== null} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="theme-console max-w-md gap-0 border border-border bg-card p-0 text-foreground sm:max-w-md">
        {table && (
          <>
            <div className="border-b border-border p-5">
              <DialogTitle className="font-sans text-xl font-semibold">
                Cerrar {table.label}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                Los celulares de la mesa quedan en solo lectura al instante.
              </DialogDescription>
            </div>
            <dl className="grid grid-cols-2 gap-y-3 p-5 text-sm">
              <dt className="text-muted-foreground">Comandas</dt>
              <dd className="text-right font-mono tnum">{live.length}</dd>
              <dt className="text-muted-foreground">Total consumido</dt>
              <dd
                data-testid="close-total"
                className="text-right font-mono text-2xl font-semibold tnum"
              >
                {formatPrice(consumed(orders), data.currency)}
              </dd>
            </dl>
            {(pending > 0 || calls > 0) && (
              <p className="mx-5 mb-5 border-l-4 border-status-warn bg-status-warn/10 px-3 py-2 text-sm text-status-warn">
                {pending > 0 &&
                  `${pending} ${pending === 1 ? "comanda sin entregar" : "comandas sin entregar"}. `}
                {calls > 0 && "Los llamados abiertos se marcan como resueltos."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 border-t border-border p-5">
              <button
                type="button"
                onClick={onCancel}
                className="h-12 border border-border text-sm font-semibold"
              >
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
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-status-urgent-ink">
        Sin datos
      </p>
      <h1 className="text-2xl font-semibold">No se pudo cargar el salón</h1>
      <p className="font-mono text-xs text-muted-foreground">{message}</p>
      <button
        type="button"
        onClick={retry}
        className="h-12 w-fit border border-border px-5 text-sm"
      >
        Reintentar
      </button>
    </main>
  );
}
