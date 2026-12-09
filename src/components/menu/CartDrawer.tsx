"use client";

import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { CartItem } from "@/lib/db/cart";
import type { Dish } from "@/lib/db/menu";
import { formatPrice } from "@/lib/format";
import { storeAlias, useTableSession } from "@/stores/table-session";

type Props = { dishesById: Map<string, Dish>; currency: string };

export function CartDrawer({ dishesById, currency }: Props) {
  const open = useTableSession((s) => s.cartOpen);
  const items = useTableSession((s) => s.items);
  const alias = useTableSession((s) => s.alias);
  const set = useTableSession((s) => s.set);
  const [error, setError] = useState<string | null>(null);

  const total = items.reduce((n, i) => n + i.quantity * (dishesById.get(i.menu_item_id)?.price_cents ?? 0), 0);
  const groups = Object.entries(
    items.reduce<Record<string, CartItem[]>>((acc, i) => ((acc[i.added_by] ??= []).push(i), acc), {}),
  ).sort(([a], [b]) => (a === alias ? -1 : b === alias ? 1 : a.localeCompare(b)));

  return (
    <Drawer open={open} onOpenChange={(o) => set({ cartOpen: o })}>
      <DrawerContent className="theme-editorial mx-auto max-h-[92dvh] w-full max-w-[430px] rounded-t-[6px] border-border bg-background text-foreground data-[vaul-drawer-direction=bottom]:max-h-[92dvh]">
        <div className="flex min-h-0 flex-col">
          <div className="border-b border-border px-5 pt-3 pb-4">
            <DrawerTitle className="font-display text-[2rem] leading-none font-normal">Pedido de la mesa</DrawerTitle>
            <DrawerDescription className="mt-2 text-[13px] text-muted-foreground">
              Lo que suma cada persona en la mesa aparece acá en vivo.
            </DrawerDescription>
            <AliasField />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
            {items.length === 0 ? (
              <div className="py-12">
                <p className="font-display text-2xl">Todavía no hay nada</p>
                <p className="mt-2 max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
                  Elegí un plato de la carta y tocá «Agregar al pedido». Lo verán todos en la mesa.
                </p>
              </div>
            ) : (
              groups.map(([who, lines]) => (
                <section key={who} className="pt-5">
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    {who}
                    {who === alias && " · vos"}
                  </h3>
                  <ul className="divide-y divide-border">
                    {lines.map((line) => (
                      <CartLine
                        key={line.id}
                        line={line}
                        dish={dishesById.get(line.menu_item_id)}
                        currency={currency}
                        onError={setError}
                      />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>

          <div className="border-t border-border px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {error && (
              <p role="alert" className="mb-3 text-sm text-status-urgent">
                {error}
              </p>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted-foreground">Subtotal</span>
              <span data-testid="cart-total" className="font-mono text-lg tnum">
                {formatPrice(total, currency)}
              </span>
            </div>
            {/* shortcut: el envío a cocina se conecta en la Fase 3 (POST /api/session/order). */}
            <button
              type="button"
              disabled
              className="mt-3 h-12 w-full bg-primary text-sm font-medium text-primary-foreground disabled:opacity-60"
            >
              Enviar pedido a cocina
            </button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function AliasField() {
  const tableCode = useTableSession((s) => s.tableCode);
  const alias = useTableSession((s) => s.alias);
  const set = useTableSession((s) => s.set);
  const [draft, setDraft] = useState(alias ?? "");

  const save = () => {
    const next = draft.trim().slice(0, 24);
    if (!next || next === alias) return setDraft(alias ?? "");
    storeAlias(tableCode, next);
    set({ alias: next });
  };

  return (
    <div className="mt-4 flex flex-col gap-2">
      <label htmlFor="alias" className="text-sm">
        Tu nombre en la mesa
      </label>
      <input
        id="alias"
        value={draft}
        maxLength={24}
        placeholder="Se asigna al agregar tu primer plato"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-11 border border-border bg-card px-3 text-[15px] outline-none placeholder:text-muted-foreground/70 focus:border-foreground"
      />
    </div>
  );
}

function CartLine({
  line,
  dish,
  currency,
  onError,
}: {
  line: CartItem;
  dish: Dish | undefined;
  currency: string;
  onError: (message: string | null) => void;
}) {
  const patch = useTableSession((s) => s.patch);
  const del = useTableSession((s) => s.del);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => ReturnType<typeof patch>) => {
    setBusy(true);
    const r = await action();
    setBusy(false);
    onError(r.ok ? null : r.error.message);
  };

  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 py-4">
      <div className="min-w-0">
        <p className="font-display text-lg leading-tight">{dish?.name ?? "Plato no disponible"}</p>
        {line.notes && <p className="mt-1 text-[13px] italic text-muted-foreground">«{line.notes}»</p>}
      </div>
      <span className="font-mono text-sm tnum">
        {formatPrice(line.quantity * (dish?.price_cents ?? 0), currency)}
      </span>
      <div className="col-span-2 flex items-center justify-between">
        <div className="flex items-center border border-border">
          <button
            type="button"
            aria-label="Restar uno"
            disabled={busy || line.quantity <= 1}
            onClick={() => run(() => patch(line.id, { quantity: line.quantity - 1 }))}
            className="grid size-10 place-items-center active:bg-muted disabled:opacity-35"
          >
            <Minus strokeWidth={1.5} className="size-4" />
          </button>
          <output className="w-9 text-center font-mono text-sm tnum">{line.quantity}</output>
          <button
            type="button"
            aria-label="Sumar uno"
            disabled={busy || line.quantity >= 20}
            onClick={() => run(() => patch(line.id, { quantity: line.quantity + 1 }))}
            className="grid size-10 place-items-center active:bg-muted disabled:opacity-35"
          >
            <Plus strokeWidth={1.5} className="size-4" />
          </button>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => del(line.id))}
          className="flex h-10 items-center gap-1.5 px-2 text-[13px] text-muted-foreground active:text-foreground disabled:opacity-35"
        >
          <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
          Quitar
        </button>
      </div>
    </li>
  );
}
