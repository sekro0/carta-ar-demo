"use client";

import { useRef, useState } from "react";
import type { Tables } from "@/types/database";
import { cn } from "@/lib/utils";

/** Plano del local compartido por /admin (editable) y /staff (solo lectura). 16:10, posiciones en % del ancho (x) y del alto (y). */
const RATIO = 10 / 16;
const SNAP = 2.5;
const MARGIN = 4;

export type Point = { x: number; y: number };
export type PlanShape = "square" | "round" | "rect";
export type PlanTable = Pick<Tables<"tables">, "id" | "code" | "seats" | "shape" | "pos_x" | "pos_y">;

const clamp = (v: number) => Math.min(100 - MARGIN, Math.max(MARGIN, v));
const snap = (v: number) => Math.round(v / SNAP) * SNAP;
export const asShape = (s: string | null | undefined): PlanShape => (s === "round" || s === "rect" ? s : "square");
const placed = (t: PlanTable) => t.pos_x != null && t.pos_y != null;

/** Tamaño en % del ancho del plano: crece con los lugares. */
export function tableSize(shape: PlanShape, seats: number) {
  const n = Math.min(seats, 12);
  if (shape === "rect") return { w: 6 + n * 1.7, h: 9 };
  const s = 8 + Math.min(n, 8) * 0.55;
  return { w: s, h: s };
}

/** Lugares libres en una grilla, lejos de las mesas ya ubicadas. */
export function freeSpots(taken: Point[], n: number): Point[] {
  const out: Point[] = [];
  const busy = [...taken];
  for (let y = 20; y <= 85 && out.length < n; y += 22.5) {
    for (let x = 12.5; x <= 90 && out.length < n; x += 16) {
      if (busy.every((p) => Math.hypot(p.x - x, (p.y - y) * RATIO) > 13)) {
        out.push({ x, y });
        busy.push({ x, y });
      }
    }
  }
  while (out.length < n) out.push({ x: 50, y: 50 });
  return out;
}

/** Posición guardada o, si la mesa nunca se ubicó, un lugar libre del plano. */
export function layout(tables: PlanTable[]) {
  const fixed = tables.filter(placed);
  const spots = freeSpots(
    fixed.map((t) => ({ x: Number(t.pos_x), y: Number(t.pos_y) })),
    tables.length - fixed.length,
  );
  let i = 0;
  return new Map(tables.map((t) => [t.id, placed(t) ? { x: Number(t.pos_x), y: Number(t.pos_y) } : spots[i++]!]));
}

type Look = { box?: string; sub?: React.ReactNode; state?: string };

type Props<T extends PlanTable> = {
  tables: T[];
  zone: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Si está, las mesas se arrastran (y se mueven con flechas). */
  onMove?: (id: string, p: Point) => void;
  testId: (t: T) => string;
  label: (t: T) => string;
  look?: (t: T) => Look;
  emptyText: string;
  /** Ancho mínimo del plano en px: por debajo se desplaza en horizontal para que las mesas sigan siendo tocables. */
  minWidth: number;
};

export function FloorPlan<T extends PlanTable>({ tables, zone, selectedId, onSelect, onMove, testId, label, look, emptyText, minWidth }: Props<T>) {
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; x0: number; y0: number; from: Point; moved: boolean } | null>(null);
  // Posición mientras se arrastra y hasta que llega la confirmación de la base.
  const [local, setLocal] = useState<Record<string, Point>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const base = layout(tables);
  const posOf = (id: string) => local[id] ?? base.get(id)!;

  const commit = (id: string, p: Point) => {
    setLocal((l) => ({ ...l, [id]: p }));
    onMove?.(id, p);
  };

  return (
    <div className="overflow-x-auto">
      <div
        ref={canvas}
        data-testid="floor-map"
        onPointerDown={(e) => e.target === e.currentTarget && onSelect(null)}
        className={cn(
          "relative aspect-[16/10] w-full select-none overflow-hidden border border-border bg-card [container-type:inline-size]",
          onMove && "touch-none",
        )}
        style={{
          minWidth,
          backgroundImage: "radial-gradient(circle, var(--border) 1px, transparent 1px)",
          backgroundSize: `${SNAP * 2}% ${(SNAP * 2) / RATIO}%`,
        }}
      >
        <span className="pointer-events-none absolute left-3 top-2 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{zone}</span>
        {!tables.length && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">{emptyText}</p>
        )}
        {tables.map((t) => {
          const p = posOf(t.id);
          const shape = asShape(t.shape);
          const { w, h } = tableSize(shape, t.seats);
          const l = look?.(t) ?? {};
          return (
            <button
              key={t.id}
              type="button"
              data-testid={testId(t)}
              data-state={l.state}
              aria-label={label(t)}
              aria-pressed={selectedId === t.id}
              onClick={() => onSelect(t.id)}
              onPointerDown={(e) => {
                if (!onMove) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { id: t.id, x0: e.clientX, y0: e.clientY, from: p, moved: false };
                onSelect(t.id);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                const rect = canvas.current?.getBoundingClientRect();
                if (!d || d.id !== t.id || !rect) return;
                const dx = e.clientX - d.x0;
                const dy = e.clientY - d.y0;
                if (!d.moved && Math.hypot(dx, dy) < 4) return;
                if (!d.moved) setDragging(t.id);
                d.moved = true;
                setLocal((prev) => ({
                  ...prev,
                  [t.id]: { x: clamp(snap(d.from.x + (dx / rect.width) * 100)), y: clamp(snap(d.from.y + (dy / rect.height) * 100)) },
                }));
              }}
              onPointerUp={() => {
                const d = drag.current;
                drag.current = null;
                setDragging(null);
                if (d?.moved) commit(t.id, posOf(t.id));
              }}
              onKeyDown={(e) => {
                const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
                if (!onMove || !step) return;
                e.preventDefault();
                setLocal((prev) => ({ ...prev, [t.id]: { x: clamp(p.x + step[0]! * SNAP), y: clamp(p.y + step[1]! * SNAP) } }));
              }}
              onKeyUp={(e) => onMove && e.key.startsWith("Arrow") && commit(t.id, p)}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 outline-none transition-[left,top] duration-150 ease-[cubic-bezier(0.2,0,0,1)]",
                onMove ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                dragging === t.id && "transition-none",
              )}
              style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${w}%`, aspectRatio: `${w} / ${h}` }}
            >
              <Chairs shape={shape} seats={t.seats} />
              <span
                className={cn(
                  "relative grid size-full place-items-center content-center overflow-hidden border-2 bg-background leading-tight",
                  shape === "round" ? "rounded-full" : "rounded-[3px]",
                  l.box ?? "border-border",
                  selectedId === t.id && "outline outline-2 outline-offset-2 outline-foreground",
                )}
              >
                <span className="font-mono text-[max(11px,1.5cqw)] font-semibold tnum">{t.code}</span>
                <span className="font-mono text-[max(9px,1cqw)] text-muted-foreground tnum">{l.sub ?? `${t.seats} lug.`}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Sillas alrededor de la mesa, en % de la caja de la mesa. */
function Chairs({ shape, seats }: { shape: PlanShape; seats: number }) {
  const n = Math.min(seats, 12);
  const spots: Point[] = [];
  if (shape === "round") {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      spots.push({ x: 50 + 66 * Math.cos(a), y: 50 + 66 * Math.sin(a) });
    }
  } else if (shape === "square" && n <= 4) {
    spots.push(
      ...[
        { x: 50, y: -16 },
        { x: 50, y: 116 },
        { x: -16, y: 50 },
        { x: 116, y: 50 },
      ].slice(0, n),
    );
  } else {
    const top = Math.ceil(n / 2);
    const bottom = n - top;
    for (let i = 0; i < top; i++) spots.push({ x: ((i + 1) / (top + 1)) * 100, y: -16 });
    for (let i = 0; i < bottom; i++) spots.push({ x: ((i + 1) / (bottom + 1)) * 100, y: 116 });
  }
  return (
    <>
      {spots.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute size-[1.4cqw] min-h-1.5 min-w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-[2px] bg-muted-foreground/50"
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
        />
      ))}
    </>
  );
}
