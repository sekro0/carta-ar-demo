"use client";

import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTableSession } from "@/stores/table-session";
import { ORDER_STEPS } from "./labels";

const time = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function OrdersTab({ currency }: { currency: string }) {
  const orders = useTableSession((s) => s.orders);
  const total = orders.filter((o) => o.status !== "cancelled").reduce((n, o) => n + o.total_cents, 0);

  if (orders.length === 0) {
    return (
      <div className="flex-1 px-5 py-10">
        <p className="font-display text-2xl">Nada enviado todavía</p>
        <p className="mt-2 max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
          Cuando envíen el pedido a cocina, acá van a ver en vivo cómo avanza cada comanda.
        </p>
      </div>
    );
  }

  return (
    <>
      <ol className="min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain px-5">
        {orders.map((order) => {
          const step = ORDER_STEPS.findIndex((s) => s.status === order.status);
          const label = order.status === "cancelled" ? "Cancelado" : (ORDER_STEPS[step]?.label ?? order.status);
          return (
            <li key={order.id} data-testid="order" className="py-5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-xl">Pedido Nº {order.order_number}</h3>
                <span className="font-mono text-xs text-muted-foreground tnum">
                  {time.format(new Date(order.created_at))}
                </span>
              </div>

              <p className="sr-only" aria-live="polite">
                Estado: {label}
              </p>
              {order.status === "cancelled" ? (
                <p data-testid="order-status" className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-status-urgent">
                  {label}
                </p>
              ) : (
                <ol aria-label="Estado del pedido" className="mt-3 grid grid-cols-4 gap-1.5">
                  {ORDER_STEPS.map((s, i) => (
                    <li
                      key={s.status}
                      aria-current={i === step ? "step" : undefined}
                      data-testid={i === step ? "order-status" : undefined}
                      className={cn(
                        "border-t-2 pt-1.5 text-[11px] transition-colors duration-200",
                        i < step && "border-foreground text-muted-foreground",
                        i === step && "border-primary font-medium text-foreground",
                        i > step && "border-border text-muted-foreground/60",
                      )}
                    >
                      {s.label}
                    </li>
                  ))}
                </ol>
              )}

              <ul className="mt-4 space-y-2">
                {order.order_items.map((line) => (
                  <li key={line.id} className="grid grid-cols-[auto_1fr_auto] gap-x-3 text-sm">
                    <span className="font-mono text-muted-foreground tnum">{line.quantity}×</span>
                    <span>
                      {line.item_name_snapshot}
                      {line.notes && <span className="block text-[13px] italic text-muted-foreground">«{line.notes}»</span>}
                    </span>
                    <span className="font-mono tnum">{formatPrice(line.unit_price_cents * line.quantity, currency)}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      <div className="flex items-baseline justify-between border-t border-border px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <span className="text-sm text-muted-foreground">Consumo de la mesa</span>
        <span className="font-mono text-lg tnum">{formatPrice(total, currency)}</span>
      </div>
    </>
  );
}
