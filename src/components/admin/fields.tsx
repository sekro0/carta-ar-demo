"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-12 w-full border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors duration-150 focus:border-foreground disabled:opacity-50";

export function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("grid content-start gap-2", className)}>
      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span>
      {children}
      {hint && !error && <span className="text-xs text-muted-foreground">{hint}</span>}
      {error && <span className="text-xs text-status-urgent-ink">{error}</span>}
    </label>
  );
}

export function PanelTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{children}</h2>
      {aside && <div className="ml-auto">{aside}</div>}
    </div>
  );
}

/** Primer error por campo de un safeParse fallido. */
export function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "");
    out[key] ??= i.message;
  }
  return out;
}

/** Borrado en dos pasos sin modal: el primer toque pide confirmación en el mismo lugar. */
export function ConfirmDelete({
  label,
  onConfirm,
  disabledReason,
}: {
  label: string;
  onConfirm: () => Promise<unknown>;
  disabledReason?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (asking)
    return (
      <span className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={async () => {
            await onConfirm();
            setAsking(false);
          }}
          className="h-11 bg-status-urgent px-3 text-xs font-semibold text-white"
        >
          Borrar
        </button>
        <button type="button" onClick={() => setAsking(false)} className="h-11 border border-border px-3 text-xs">
          No
        </button>
      </span>
    );
  return (
    <button
      type="button"
      disabled={Boolean(disabledReason)}
      title={disabledReason}
      aria-label={`Borrar ${label}`}
      onClick={() => setAsking(true)}
      className="grid size-11 shrink-0 place-items-center text-muted-foreground hover:text-status-urgent-ink disabled:opacity-30"
    >
      <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
    </button>
  );
}

/** Flechas para subir/bajar un elemento en listas ordenadas por sort_order. */
export function MoveButtons({ label, onMove, first, last }: { label: string; onMove: (delta: -1 | 1) => void; first: boolean; last: boolean }) {
  const cls = "grid h-11 w-9 shrink-0 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-25";
  return (
    <span className="flex shrink-0">
      <button type="button" disabled={first} aria-label={`Subir ${label}`} onClick={() => onMove(-1)} className={cls}>
        <ArrowUp aria-hidden strokeWidth={1.5} className="size-4" />
      </button>
      <button type="button" disabled={last} aria-label={`Bajar ${label}`} onClick={() => onMove(1)} className={cls}>
        <ArrowDown aria-hidden strokeWidth={1.5} className="size-4" />
      </button>
    </span>
  );
}

/** Mueve el elemento `id` una posición y devuelve los ids en el nuevo orden. */
export function moved<T extends { id: string }>(list: T[], id: string, delta: -1 | 1) {
  const ids = list.map((x) => x.id);
  const i = ids.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  return ids;
}
