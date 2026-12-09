"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Plus, Printer, Save, Trash2 } from "lucide-react";
import { deleteTable, saveTable, type AdminData, type AdminTable } from "@/lib/db/admin";
import { tableSchema } from "@/lib/validators/admin";
import { cn } from "@/lib/utils";
import { PanelTitle, fieldErrors, inputClass } from "./fields";
import type { Run } from "./AdminBoard";

type Row = { code: string; label: string; zone: string; seats: string; sort_order: string };

const toRow = (t: AdminTable | null, nextOrder: number): Row => ({
  code: t?.code ?? "",
  label: t?.label ?? "",
  zone: t?.zone ?? "Salón",
  seats: String(t?.seats ?? 4),
  sort_order: String(t?.sort_order ?? nextOrder),
});

export function TablesTab({ data, run }: { data: AdminData; run: Run }) {
  const [origin, setOrigin] = useState("");
  const [printOnly, setPrintOnly] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    const reset = () => setPrintOnly(null);
    window.addEventListener("afterprint", reset);
    return () => window.removeEventListener("afterprint", reset);
  }, []);

  // El print se dispara después de que React aplicó el filtro de "solo esta mesa".
  useEffect(() => {
    if (printOnly) window.print();
  }, [printOnly]);

  const nextOrder = Math.max(0, ...data.tables.map((t) => t.sort_order)) + 1;

  return (
    <div className="grid gap-8 p-5 print:p-0">
      <section aria-labelledby="tables-admin-title" className="grid gap-4 print:hidden">
        <PanelTitle>
          <span id="tables-admin-title">Mesas</span> <span className="font-mono text-foreground tnum">{data.tables.length}</span>
        </PanelTitle>
        <div className="overflow-x-auto border border-border bg-card">
          <div className="grid min-w-[760px] grid-cols-[110px_1fr_1fr_90px_90px_112px] gap-2 border-b border-border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            <span>Código</span>
            <span>Nombre</span>
            <span>Zona</span>
            <span>Asientos</span>
            <span>Orden</span>
            <span />
          </div>
          {data.tables.map((t) => (
            <TableRow key={t.id} table={t} nextOrder={nextOrder} run={run} />
          ))}
          <TableRow key={`new-${data.tables.length}`} table={null} nextOrder={nextOrder} run={run} />
        </div>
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

function TableRow({ table, nextOrder, run }: { table: AdminTable | null; nextOrder: number; run: Run }) {
  const [row, setRow] = useState(() => toRow(table, nextOrder));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof Row, v: string) => setRow((r) => ({ ...r, [k]: v }));
  const isOpen = Boolean(table?.active_session_id);

  const save = async () => {
    const parsed = tableSchema.safeParse({ ...row, seats: Number(row.seats), sort_order: Number(row.sort_order) });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
    setErrors({});
    const ok = await run((db) => saveTable(db, table?.id ?? null, parsed.data), table ? "Mesa actualizada" : "Mesa creada");
    if (ok && !table) setRow(toRow(null, nextOrder + 1));
  };

  const cell = cn(inputClass, "h-11 font-mono text-xs");
  return (
    <form
      data-testid={table ? `admin-table-${table.code}` : "admin-table-new"}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className={cn("grid min-w-[760px] grid-cols-[110px_1fr_1fr_90px_90px_112px] items-start gap-2 px-3 py-2", !table && "border-t border-dashed border-border")}
    >
      <input aria-label="Código" placeholder="M09" value={row.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className={cell} />
      <input aria-label="Nombre" placeholder="Mesa 09" value={row.label} onChange={(e) => set("label", e.target.value)} className={cn(cell, "font-sans text-sm")} />
      <input aria-label="Zona" value={row.zone} onChange={(e) => set("zone", e.target.value)} className={cn(cell, "font-sans text-sm")} />
      <input aria-label="Asientos" inputMode="numeric" value={row.seats} onChange={(e) => set("seats", e.target.value)} className={cn(cell, "tnum")} />
      <input aria-label="Orden" inputMode="numeric" value={row.sort_order} onChange={(e) => set("sort_order", e.target.value)} className={cn(cell, "tnum")} />
      <div className="flex gap-1">
        <button
          type="submit"
          aria-label={table ? `Guardar ${table.code}` : "Agregar mesa"}
          className={cn("grid size-11 place-items-center", table ? "border border-border hover:border-foreground" : "bg-foreground text-background")}
        >
          {table ? <Save aria-hidden strokeWidth={1.5} className="size-4" /> : <Plus aria-hidden strokeWidth={1.5} className="size-4" />}
        </button>
        {table && (
          <button
            type="button"
            disabled={isOpen}
            title={isOpen ? "Cerrala desde el salón antes de borrarla" : undefined}
            aria-label={`Borrar ${table.code}`}
            onClick={() => run((db) => deleteTable(db, table.id), "Mesa borrada")}
            className="grid size-11 place-items-center text-muted-foreground hover:text-status-urgent-ink disabled:opacity-30"
          >
            <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
          </button>
        )}
      </div>
      {Object.keys(errors).length > 0 && (
        <p className="col-span-full text-xs text-status-urgent-ink">{Object.values(errors).join(" · ")}</p>
      )}
    </form>
  );
}
