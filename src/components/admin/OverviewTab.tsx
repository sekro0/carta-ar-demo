"use client";

import { ArrowRight, CheckCircle2, ExternalLink, Plus, Printer } from "lucide-react";
import type { AdminData } from "@/lib/db/admin";
import { formatPrice } from "@/lib/format";
import { PanelTitle } from "./fields";
import type { TabId } from "./AdminBoard";
import type { MenuStart } from "./MenuTab";

type Todo = { text: string; action: string; onClick: () => void };

export function OverviewTab({ data, go }: { data: AdminData; go: (tab: TabId, start?: MenuStart) => void }) {
  const { venue, dishes, categories, tables, today } = data;
  const money = (c: number) => formatPrice(c, venue.currency_symbol);

  const sales = today.reduce((s, o) => s + o.total_cents, 0);
  const openTables = tables.filter((t) => t.active_session_id).length;
  const soldOut = dishes.filter((d) => !d.is_available).length;
  const noPlate = dishes.filter((d) => !d.plate_diameter_cm).length;
  const hiddenCats = categories.filter((c) => !c.is_active).length;
  const emptyCats = categories.filter((c) => !dishes.some((d) => d.category_id === c.id)).length;

  const top = new Map<string, number>();
  for (const o of today) for (const i of o.order_items) top.set(i.item_name_snapshot, (top.get(i.item_name_snapshot) ?? 0) + i.quantity);
  const ranking = [...top].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const todos: Todo[] = [];
  if (!categories.length) todos.push({ text: "Todavía no hay categorías en la carta", action: "Crear categoría", onClick: () => go("menu") });
  if (!tables.length) todos.push({ text: "No hay mesas cargadas: sin mesas no hay QR", action: "Agregar mesas", onClick: () => go("tables") });
  if (soldOut)
    todos.push({
      text: `${soldOut} ${soldOut === 1 ? "plato figura" : "platos figuran"} como agotado`,
      action: "Revisar",
      onClick: () => go("menu", { filter: "soldout" }),
    });
  if (noPlate)
    todos.push({
      text: `${noPlate} ${noPlate === 1 ? "plato no ofrece" : "platos no ofrecen"} "Ver en tu plato" (falta el diámetro)`,
      action: "Completar",
      onClick: () => go("menu", { filter: "noplate" }),
    });
  if (emptyCats) todos.push({ text: `${emptyCats} ${emptyCats === 1 ? "categoría vacía" : "categorías vacías"}`, action: "Ver carta", onClick: () => go("menu") });
  if (hiddenCats)
    todos.push({
      text: `${hiddenCats} ${hiddenCats === 1 ? "categoría oculta" : "categorías ocultas"} para los comensales`,
      action: "Ver carta",
      onClick: () => go("menu"),
    });

  const stats = [
    { label: "Vendido hoy", value: money(sales) },
    { label: "Comandas", value: String(today.length) },
    { label: "Ticket promedio", value: today.length ? money(Math.round(sales / today.length)) : "—" },
    { label: "Mesas abiertas", value: `${openTables}/${tables.length}` },
  ];

  return (
    <div className="grid gap-8 p-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid content-start gap-8">
        <section aria-labelledby="today-title" className="grid gap-3">
          <PanelTitle>
            <span id="today-title">Hoy</span>
          </PanelTitle>
          <dl className="grid grid-cols-2 border-l border-t border-border bg-card lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="grid gap-2 border-b border-r border-border p-5">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className="font-mono text-2xl font-semibold tnum">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="todo-title" className="grid gap-3">
          <PanelTitle>
            <span id="todo-title">Para revisar</span>
          </PanelTitle>
          {todos.length ? (
            <ul className="divide-y divide-border border border-border bg-card">
              {todos.map((t) => (
                <li key={t.text} className="flex items-center gap-4 py-2 pl-4 pr-2">
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-status-warn" />
                  <span className="flex-1 text-sm">{t.text}</span>
                  <button type="button" onClick={t.onClick} className="flex h-11 shrink-0 items-center gap-2 border border-border px-4 text-sm hover:border-foreground">
                    {t.action}
                    <ArrowRight aria-hidden strokeWidth={1.5} className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-3 border border-border bg-card p-4 text-sm">
              <CheckCircle2 aria-hidden strokeWidth={1.5} className="size-5 text-status-ok" />
              La carta está completa y todos los platos se pueden pedir.
            </p>
          )}
        </section>
      </div>

      <div className="grid content-start gap-8">
        <section aria-labelledby="quick-title" className="grid gap-3">
          <PanelTitle>
            <span id="quick-title">Accesos rápidos</span>
          </PanelTitle>
          <div className="grid gap-2">
            <Quick onClick={() => go("menu", { filter: "all", create: true })} disabled={!categories.length} icon={<Plus aria-hidden strokeWidth={1.5} className="size-4" />}>
              Cargar un plato nuevo
            </Quick>
            <Quick onClick={() => go("tables")} icon={<Printer aria-hidden strokeWidth={1.5} className="size-4" />}>
              Agregar mesas o imprimir QRs
            </Quick>
            {tables[0] && (
              <a
                href={`/m/${tables[0].code}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-12 items-center gap-3 border border-border bg-card px-4 text-sm hover:border-foreground"
              >
                <ExternalLink aria-hidden strokeWidth={1.5} className="size-4" />
                Ver la carta como comensal ({tables[0].code})
              </a>
            )}
          </div>
        </section>

        <section aria-labelledby="top-title" className="grid gap-3">
          <PanelTitle>
            <span id="top-title">Lo más pedido hoy</span>
          </PanelTitle>
          {ranking.length ? (
            <ol className="divide-y divide-border border border-border bg-card">
              {ranking.map(([name, qty], i) => (
                <li key={name} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <span className="w-4 font-mono text-xs text-muted-foreground tnum">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className="font-mono tnum">×{qty}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="border border-border bg-card p-4 text-sm text-muted-foreground">Todavía no hay comandas hoy.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Quick({ children, icon, onClick, disabled }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-12 items-center gap-3 border border-border bg-card px-4 text-left text-sm hover:border-foreground disabled:opacity-50"
    >
      {icon}
      {children}
    </button>
  );
}
