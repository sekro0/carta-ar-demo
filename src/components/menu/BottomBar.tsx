"use client";

import { BellRing, KeyRound, Lock, ReceiptText } from "lucide-react";
import type { Dish } from "@/lib/db/menu";
import { formatPrice } from "@/lib/format";
import { useTableSession } from "@/stores/table-session";

type Props = { dishesById: Map<string, Dish>; currency: string };

export function BottomBar({ dishesById, currency }: Props) {
  const isOpen = useTableSession((s) => s.isOpen);
  const sessionId = useTableSession((s) => s.sessionId);
  const pinRequired = useTableSession((s) => s.pinRequired);
  const items = useTableSession((s) => s.items);
  const set = useTableSession((s) => s.set);

  const count = items.reduce((n, i) => n + i.quantity, 0);
  const total = items.reduce((n, i) => n + i.quantity * (dishesById.get(i.menu_item_id)?.price_cents ?? 0), 0);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[430px] border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
      {!isOpen ? (
        <p className="flex h-14 items-center gap-2.5 px-5 text-[13px] text-muted-foreground">
          <Lock aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
          Mesa cerrada. Podés recorrer la carta; para pedir, solicitá la apertura al personal.
        </p>
      ) : (
        <div className="grid h-16 grid-cols-[auto_1fr]">
          {/* shortcut: el llamado al mozo se conecta en la Fase 3 (POST /api/session/call). */}
          <button
            type="button"
            disabled
            className="flex items-center gap-2 border-r border-border px-5 text-sm disabled:text-muted-foreground"
          >
            <BellRing aria-hidden strokeWidth={1.5} className="size-[18px]" />
            Llamar al mozo
          </button>
          {!sessionId && pinRequired ? (
            <button
              type="button"
              onClick={() => set({ pinOpen: true })}
              className="flex items-center justify-center gap-2 bg-primary text-sm font-medium text-primary-foreground active:opacity-90"
            >
              <KeyRound aria-hidden strokeWidth={1.5} className="size-[18px]" />
              Ingresar PIN de la mesa
            </button>
          ) : (
            <button
              type="button"
              onClick={() => set({ cartOpen: true })}
              disabled={!sessionId}
              aria-label={`Pedido de la mesa: ${count} ${count === 1 ? "ítem" : "ítems"}`}
              className="flex items-center justify-between gap-3 bg-foreground px-5 text-background transition-opacity active:opacity-90 disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5 text-sm">
                <ReceiptText aria-hidden strokeWidth={1.5} className="size-[18px]" />
                Pedido de la mesa
              </span>
              <span className="flex items-baseline gap-3 font-mono text-sm tnum">
                <span data-testid="cart-count" className="grid h-6 min-w-6 place-items-center bg-background px-1.5 text-xs text-foreground">
                  {count}
                </span>
                {count > 0 && formatPrice(total, currency)}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
