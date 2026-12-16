"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Circle, Minus, Plus, Printer, RectangleHorizontal, Square } from "lucide-react";
import { createTables, deleteTable, moveTable, saveTable, type AdminData, type AdminTable } from "@/lib/db/admin";
import { tableSchema, type TableInput, type TableShape } from "@/lib/validators/admin";
import { cn } from "@/lib/utils";
import { ConfirmDelete, Field, PanelTitle, fieldErrors, inputClass } from "./fields";
import { FloorPlan, asShape, freeSpots, layout } from "@/components/console/FloorPlan";
import type { Run } from "./AdminBoard";

const SHAPES: { id: TableShape; label: string; icon: typeof Square }[] = [
  { id: "square", label: "Cuadrada", icon: Square },
  { id: "round", label: "Redonda", icon: Circle },
  { id: "rect", label: "Rectangular", icon: RectangleHorizontal },
];

export function TablesTab({ data, run }: { data: AdminData; run: Run }) {
  // Solo se monta en cliente (el panel pinta skeleton en SSR), así que window existe.
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const [printOnly, setPrintOnly] = useState<string | null>(null);
  const [extraZones, setExtraZones] = useState<string[]>([]);
  const zones = [...new Set([...data.tables.map((t) => t.zone), ...extraZones])];
  const [zone, setZone] = useState(zones[0] ?? "Salón");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newZone, setNewZone] = useState<string | null>(null);

  useEffect(() => {
    const reset = () => setPrintOnly(null);
    window.addEventListener("afterprint", reset);
    return () => window.removeEventListener("afterprint", reset);
  }, []);

  // El print se dispara después de que React aplicó el filtro de "solo esta mesa".
  useEffect(() => {
    if (printOnly) window.print();
  }, [printOnly]);

  const nextOrder = Math.max(0, ...data.tables.map((t) => t.sort_order)) + 1;
  const inZone = data.tables.filter((t) => t.zone === zone);
  const selected = data.tables.find((t) => t.id === selectedId) ?? null;
  const allZones = zones.includes(zone) ? zones : [...zones, zone];

  /** Crea mesas en lugares libres de la zona actual y selecciona la primera. */
  const addTables = async (n: number, seats: number, shape: TableShape) => {
    const placed = [...layout(inZone).values()];
    const spots = freeSpots(placed, n);
    const rows: TableInput[] = nextCodes(data.tables, n).map((code, i) => ({
      code,
      label: labelFor(code),
      zone,
      seats,
      shape,
      sort_order: nextOrder + i,
      pos_x: spots[i]!.x,
      pos_y: spots[i]!.y,
    }));
    let ids: string[] = [];
    const ok = await run(async (db) => {
      ids = await createTables(db, rows);
    }, n === 1 ? `${rows[0]!.label} creada: arrastrala a su lugar` : `${n} mesas creadas en ${zone}`);
    if (ok && ids[0]) setSelectedId(ids[0]);
  };

  return (
    <div className="grid gap-8 p-5 print:p-0">
      <section aria-labelledby="tables-admin-title" className="grid gap-4 print:hidden">
        <PanelTitle
          aside={
            <button
              type="button"
              onClick={() => void addTables(1, 4, "square")}
              className="flex h-12 items-center gap-2 bg-foreground px-5 text-sm font-semibold text-background active:scale-[0.98]"
            >
              <Plus aria-hidden strokeWidth={1.5} className="size-4" />
              Agregar mesa
            </button>
          }
        >
          <span id="tables-admin-title">Mapa del local</span> <span className="font-mono text-foreground tnum">{data.tables.length}</span>
        </PanelTitle>

        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Zonas" className="flex flex-wrap border border-border">
            {allZones.map((z) => (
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
                  "flex h-11 items-center gap-2 px-4 text-sm transition-colors duration-150",
                  zone === z ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {z}
                <span className="font-mono text-xs tnum">{data.tables.filter((t) => t.zone === z).length}</span>
              </button>
            ))}
          </div>
          {newZone === null ? (
            <button type="button" onClick={() => setNewZone("")} className="flex h-11 items-center gap-2 px-3 text-sm text-muted-foreground hover:text-foreground">
              <Plus aria-hidden strokeWidth={1.5} className="size-4" />
              Nueva zona
            </button>
          ) : (
            <form
              className="flex"
              onSubmit={(e) => {
                e.preventDefault();
                const z = newZone.trim().slice(0, 30);
                if (z) {
                  setExtraZones((x) => [...x, z]);
                  setZone(z);
                  setSelectedId(null);
                }
                setNewZone(null);
              }}
            >
              <input
                autoFocus
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                onBlur={(e) => !e.target.value.trim() && setNewZone(null)}
                placeholder="Ej: Terraza, Barra, Patio"
                aria-label="Nombre de la nueva zona"
                className={cn(inputClass, "h-11 w-52")}
              />
              <button type="submit" className="h-11 border border-l-0 border-border px-4 text-sm">
                Crear
              </button>
            </form>
          )}
          <p className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-[2px] border-2 border-border" /> Libre
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-[2px] border-2 border-status-warn" /> Abierta
            </span>
          </p>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid content-start gap-2">
            <FloorPlan
              key={zone}
              zone={zone}
              tables={inZone}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onMove={(id, p) => void run((db) => moveTable(db, id, p.x, p.y))}
              testId={(t) => `admin-table-${t.code}`}
              label={(t) => `${t.label}, ${t.seats} lugares, ${t.active_session_id ? "abierta" : "libre"}. Arrastrá o usá las flechas para moverla.`}
              look={(t) => ({ box: t.active_session_id ? "border-status-warn" : undefined })}
              emptyText='Esta zona no tiene mesas. Usá "Agregar mesa" y después arrastrala a su lugar.'
              minWidth={560}
            />
            <p className="text-xs text-muted-foreground">
              Arrastrá las mesas para ubicarlas como en el local. Tocá una para editarla. Con el teclado: seleccionala y usá las flechas.
            </p>
          </div>
          <aside aria-label="Mesa seleccionada" className="grid content-start gap-4">
            {selected ? (
              <TableEditor
                key={selected.id}
                table={selected}
                run={run}
                onPrint={() => setPrintOnly(selected.id)}
                onDone={(z) => {
                  if (z !== zone) setZone(z);
                }}
                onDeleted={() => setSelectedId(null)}
              />
            ) : (
              <>
                <div className="border border-border bg-card p-4 text-sm text-muted-foreground">
                  Seleccioná una mesa del mapa para cambiar su nombre, lugares, forma o zona.
                </div>
                <BulkAdd key={zone} zone={zone} tables={data.tables} onAdd={addTables} />
              </>
            )}
          </aside>
        </div>
        <datalist id="table-zones">
          {allZones.map((z) => (
            <option key={z} value={z} />
          ))}
        </datalist>
      </section>

      <section aria-labelledby="qr-title" className="grid gap-4">
        <div className="print:hidden">
          <PanelTitle
            aside={
              <button
                type="button"
                onClick={() => window.print()}
                className="flex h-12 items-center gap-2 bg-foreground px-5 text-sm font-semibold text-background active:scale-[0.98]"
              >
                <Printer aria-hidden strokeWidth={1.5} className="size-4" />
                Imprimir hoja de QRs
              </button>
            }
          >
            <span id="qr-title">Códigos QR</span>
          </PanelTitle>
          <p className="mt-2 text-sm text-muted-foreground">
            Apuntan a <span className="font-mono">{origin || "…"}/m/CÓDIGO</span>. Generalos desde la dirección que van a usar los
            comensales (red local o dominio público).
          </p>
        </div>
        <ul data-testid="qr-sheet" className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 print:grid-cols-2 print:gap-6">
          {data.tables.map((t) => {
            const url = `${origin}/m/${t.code}`;
            return (
              <li
                key={t.id}
                data-testid="qr-card"
                data-code={t.code}
                className={cn(
                  "flex break-inside-avoid flex-col items-center gap-3 border border-border bg-card p-5 text-center",
                  printOnly && printOnly !== t.id && "print:hidden",
                )}
              >
                <div className="bg-white p-3">
                  {origin ? (
                    <QRCodeSVG value={url} size={168} level="M" marginSize={0} fgColor="#111214" bgColor="#FFFFFF" title={`QR de ${t.label}`} />
                  ) : (
                    <div className="size-[168px]" />
                  )}
                </div>
                <div>
                  <p className="font-mono text-3xl font-semibold tnum">{t.code}</p>
                  <p className="text-sm">
                    {t.label} · {t.zone}
                  </p>
                  <p className="mt-1 hidden font-mono text-[10px] text-muted-foreground print:block">{url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintOnly(t.id)}
                  className="flex h-12 items-center gap-2 border border-border px-4 text-sm hover:border-foreground print:hidden"
                >
                  <Printer aria-hidden strokeWidth={1.5} className="size-4" />
                  Imprimir solo esta
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** Próximos códigos siguiendo el patrón existente (M08 → M09, M10…). */
export function nextCodes(tables: AdminTable[], n: number) {
  let prefix = "M";
  let width = 2;
  let max = 0;
  for (const t of tables) {
    const m = /^([A-Z-]*)(\d+)$/.exec(t.code);
    if (m && Number(m[2]) >= max) [prefix, width, max] = [m[1]!, m[2]!.length, Number(m[2])];
  }
  const taken = new Set(tables.map((t) => t.code));
  const out: string[] = [];
  for (let i = max + 1; out.length < n && i < max + 1000; i++) {
    const code = `${prefix}${String(i).padStart(width, "0")}`;
    if (code.length <= 8 && !taken.has(code)) out.push(code);
  }
  return out;
}

const labelFor = (code: string) => {
  const digits = /(\d+)$/.exec(code)?.[1];
  return digits ? `Mesa ${digits}` : `Mesa ${code}`;
};

type Draft = { code: string; label: string; zone: string; seats: number; shape: TableShape };

function TableEditor({
  table,
  run,
  onPrint,
  onDone,
  onDeleted,
}: {
  table: AdminTable;
  run: Run;
  onPrint: () => void;
  onDone: (zone: string) => void;
  onDeleted: () => void;
}) {
  const initial: Draft = { code: table.code, label: table.label, zone: table.zone, seats: table.seats, shape: asShape(table.shape) };
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const open = Boolean(table.active_session_id);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const movedZone = draft.zone.trim() !== table.zone;
    const parsed = tableSchema.safeParse({
      ...draft,
      sort_order: table.sort_order,
      // Al cambiar de zona se reubica sola en el plano nuevo.
      pos_x: movedZone ? null : table.pos_x,
      pos_y: movedZone ? null : table.pos_y,
    });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
    setErrors({});
    if (await run((db) => saveTable(db, table.id, parsed.data), `${parsed.data.label} actualizada`)) onDone(parsed.data.zone);
  };

  return (
    <form onSubmit={save} noValidate className="grid gap-4 border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <p className="flex-1 font-mono text-2xl font-semibold tnum">{table.code}</p>
        <span className="flex items-center gap-2 text-xs">
          <span aria-hidden className={cn("size-2 rounded-full", open ? "bg-status-warn" : "bg-status-ok")} />
          {open ? "Abierta ahora" : "Libre"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Código" error={errors.code}>
          <input value={draft.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className={cn(inputClass, "font-mono")} />
        </Field>
        <Field label="Nombre" error={errors.label}>
          <input value={draft.label} onChange={(e) => set("label", e.target.value)} className={inputClass} />
        </Field>
      </div>
      <Field label="Zona" error={errors.zone}>
        <input list="table-zones" value={draft.zone} onChange={(e) => set("zone", e.target.value)} className={inputClass} />
      </Field>
      <div className="grid gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Lugares</span>
        <div className="flex">
          <button type="button" aria-label="Un lugar menos" disabled={draft.seats <= 1} onClick={() => set("seats", draft.seats - 1)} className="grid size-12 place-items-center border border-border disabled:opacity-40">
            <Minus aria-hidden strokeWidth={1.5} className="size-4" />
          </button>
          <output aria-live="polite" className="grid h-12 w-16 place-items-center border-y border-border font-mono text-lg tnum">
            {draft.seats}
          </output>
          <button type="button" aria-label="Un lugar más" disabled={draft.seats >= 30} onClick={() => set("seats", draft.seats + 1)} className="grid size-12 place-items-center border border-border disabled:opacity-40">
            <Plus aria-hidden strokeWidth={1.5} className="size-4" />
          </button>
        </div>
        {errors.seats && <span className="text-xs text-status-urgent-ink">{errors.seats}</span>}
      </div>
      <div className="grid gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Forma</span>
        <div role="radiogroup" aria-label="Forma de la mesa" className="grid grid-cols-3 gap-2">
          {SHAPES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={draft.shape === s.id}
              onClick={() => set("shape", s.id)}
              className={cn(
                "grid h-16 place-items-center content-center gap-1 border text-xs",
                draft.shape === s.id ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              <s.icon aria-hidden strokeWidth={1.5} className="size-5" />
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <button
        type="submit"
        disabled={!dirty}
        className="h-12 bg-foreground text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-40"
      >
        {dirty ? "Guardar cambios" : "Sin cambios"}
      </button>
      <div className="flex items-center gap-2 border-t border-border pt-4">
        <button type="button" onClick={onPrint} className="flex h-11 items-center gap-2 border border-border px-3 text-sm hover:border-foreground">
          <Printer aria-hidden strokeWidth={1.5} className="size-4" />
          Imprimir su QR
        </button>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          Borrar
          <ConfirmDelete
            label={table.code}
            disabledReason={open ? "Cerrala desde el salón antes de borrarla" : undefined}
            onConfirm={async () => {
              if (await run((db) => deleteTable(db, table.id), `${table.label} borrada`)) onDeleted();
            }}
          />
        </span>
      </div>
    </form>
  );
}

function BulkAdd({ zone, tables, onAdd }: { zone: string; tables: AdminTable[]; onAdd: (n: number, seats: number, shape: TableShape) => Promise<void> }) {
  const [count, setCount] = useState("4");
  const [seats, setSeats] = useState("4");
  const [shape, setShape] = useState<TableShape>("square");
  const n = Math.min(30, Math.max(0, Math.floor(Number(count)) || 0));
  const s = Math.floor(Number(seats));
  const codes = nextCodes(tables, n);
  const valid = n > 0 && s >= 1 && s <= 30;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void onAdd(n, s, shape);
      }}
      className="grid gap-3 border border-border bg-card p-4"
    >
      <p className="text-sm font-semibold">Agregar varias mesas en {zone}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 text-xs text-muted-foreground">
          Cantidad
          <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} className={cn(inputClass, "font-mono tnum")} />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Lugares c/u
          <input inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} className={cn(inputClass, "font-mono tnum")} />
        </label>
      </div>
      <div role="radiogroup" aria-label="Forma de las mesas nuevas" className="grid grid-cols-3 gap-2">
        {SHAPES.map((sh) => (
          <button
            key={sh.id}
            type="button"
            role="radio"
            aria-checked={shape === sh.id}
            aria-label={sh.label}
            onClick={() => setShape(sh.id)}
            className={cn("grid h-11 place-items-center border", shape === sh.id ? "border-foreground" : "border-border text-muted-foreground")}
          >
            <sh.icon aria-hidden strokeWidth={1.5} className="size-4" />
          </button>
        ))}
      </div>
      <button
        type="submit"
        disabled={!valid}
        className="flex h-12 items-center justify-center gap-2 border border-foreground text-sm font-semibold disabled:opacity-40"
      >
        <Plus aria-hidden strokeWidth={1.5} className="size-4" />
        Crear {n || ""} mesas
      </button>
      {codes.length > 0 && (
        <p className="font-mono text-xs text-muted-foreground">
          {codes.slice(0, 5).join(", ")}
          {codes.length > 5 && ` … ${codes.at(-1)}`}
        </p>
      )}
    </form>
  );
}
