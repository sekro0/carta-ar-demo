"use client";

import { useState } from "react";
import Image from "next/image";
import { Box, Clock, Info, KeyRound, Minus, Plus } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { Dish } from "@/lib/db/menu";
import { formatCm, formatPrice } from "@/lib/format";
import { useTableSession } from "@/stores/table-session";

type Props = {
  dish: Dish | null;
  currency: string;
  onClose: () => void;
  onOpenAr: (dish: Dish) => void;
};

const MAX_QTY = 20;

export function DishDetailDrawer({ dish, currency, onClose, onOpenAr }: Props) {
  // Conserva el último plato para que el contenido no desaparezca durante la animación de cierre.
  const [shown, setShown] = useState(dish);
  if (dish && dish !== shown) setShown(dish);

  return (
    <Drawer open={dish !== null} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="theme-editorial mx-auto max-h-[92dvh] w-full max-w-[430px] rounded-t-[6px] border-border bg-background text-foreground data-[vaul-drawer-direction=bottom]:max-h-[92dvh]">
        {shown && (
          <DishDetail
            key={shown.id}
            dish={shown}
            currency={currency}
            onOpenAr={onOpenAr}
            onAdded={onClose}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function DishDetail({
  dish,
  currency,
  onOpenAr,
  onAdded,
}: Omit<Props, "dish" | "onClose"> & { dish: Dish; onAdded: () => void }) {
  const tableOpen = useTableSession((s) => s.isOpen);
  const sessionId = useTableSession((s) => s.sessionId);
  const pinRequired = useTableSession((s) => s.pinRequired);
  const set = useTableSession((s) => s.set);
  const add = useTableSession((s) => s.add);
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    const r = await add({ menuItemId: dish.id, quantity: qty, notes: notes.trim() || undefined });
    setBusy(false);
    if (r.ok) onAdded();
    else setError(r.error.message);
  };
  const soldOut = !dish.is_available;
  const dims = dish.dimensions_cm;

  return (
    <div className="overflow-y-auto overscroll-contain">
      <div className="relative mx-5 mt-4 aspect-[4/3] overflow-hidden bg-muted">
        <Image src={dish.image_url} alt={dish.name} fill sizes="(max-width: 430px) 100vw, 430px" className="object-cover" />
      </div>

      <div className="px-5 pt-5">
        <div className="flex items-start justify-between gap-4">
          <DrawerTitle className="font-display text-[2rem] leading-[1.02] font-normal">{dish.name}</DrawerTitle>
          <span className="pt-2 font-mono text-base tnum">{formatPrice(dish.price_cents, currency)}</span>
        </div>
        <DrawerDescription className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
          {dish.description}
        </DrawerDescription>

        <dl className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-y border-border py-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock aria-hidden strokeWidth={1.5} className="size-3.5" />
            <dt className="sr-only">Tiempo estimado</dt>
            <dd className="font-mono tnum">{dish.prep_time_min} min</dd>
          </div>
          {dish.dietary_tags.length > 0 && (
            <div className="flex gap-3">
              <dt className="sr-only">Etiquetas</dt>
              {dish.dietary_tags.map((t) => (
                <dd key={t} className="uppercase tracking-[0.14em]">
                  {t}
                </dd>
              ))}
            </div>
          )}
        </dl>

        {dish.model_glb_url && (
          <button
            type="button"
            onClick={() => onOpenAr(dish)}
            className="mt-5 flex h-14 w-full items-center justify-between border border-foreground px-4 text-left transition-transform duration-150 active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <Box aria-hidden strokeWidth={1.5} className="size-5" />
              <span className="text-sm font-medium">Ver en 3D / En tu mesa</span>
            </span>
            {dims && (
              <span className="font-mono text-xs text-muted-foreground tnum">
                {formatCm(dims.width)} × {formatCm(dims.depth)} cm
              </span>
            )}
          </button>
        )}

        {!soldOut && tableOpen && (
          <div className="mt-6 space-y-5">
            <div className="flex items-center justify-between">
              <span id="qty-label" className="text-sm">
                Cantidad
              </span>
              <div role="group" aria-labelledby="qty-label" className="flex items-center border border-border">
                <button
                  type="button"
                  aria-label="Restar uno"
                  disabled={qty <= 1}
                  onClick={() => setQty((q) => q - 1)}
                  className="grid size-11 place-items-center disabled:opacity-35 active:bg-muted"
                >
                  <Minus strokeWidth={1.5} className="size-4" />
                </button>
                <output aria-live="polite" className="w-10 text-center font-mono text-sm tnum">
                  {qty}
                </output>
                <button
                  type="button"
                  aria-label="Sumar uno"
                  disabled={qty >= MAX_QTY}
                  onClick={() => setQty((q) => q + 1)}
                  className="grid size-11 place-items-center disabled:opacity-35 active:bg-muted"
                >
                  <Plus strokeWidth={1.5} className="size-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="dish-notes" className="text-sm">
                Notas para la cocina
              </label>
              <textarea
                id="dish-notes"
                rows={2}
                maxLength={140}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Punto jugoso, sin cebolla…"
                className="resize-none border border-border bg-card px-3 py-2.5 text-[15px] outline-none placeholder:text-muted-foreground/70 focus:border-foreground"
              />
            </div>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 mt-6 border-t border-border bg-background px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {soldOut ? (
          <p className="py-3 text-sm text-muted-foreground">Este plato está agotado por hoy.</p>
        ) : !tableOpen ? (
          <p className="flex gap-2.5 py-3 text-sm leading-relaxed text-muted-foreground">
            <Info aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 shrink-0" />
            Solicitá la apertura de la mesa al personal para pedir desde acá.
          </p>
        ) : !sessionId && pinRequired ? (
          <button
            type="button"
            onClick={() => set({ pinOpen: true })}
            className="flex h-12 w-full items-center justify-center gap-2 border border-foreground text-sm font-medium active:scale-[0.99]"
          >
            <KeyRound aria-hidden strokeWidth={1.5} className="size-4" />
            Ingresá el PIN de la mesa para pedir
          </button>
        ) : (
          <>
            {error && (
              <p role="alert" className="mb-2 text-sm text-status-urgent">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={submit}
              disabled={busy || !sessionId}
              className="flex h-12 w-full items-center justify-between bg-primary px-4 text-sm font-medium text-primary-foreground transition-[opacity,transform] duration-150 active:scale-[0.99] disabled:opacity-60"
            >
              <span>{busy ? "Agregando" : "Agregar al pedido"}</span>
              <span className="font-mono tnum">{formatPrice(dish.price_cents * qty, currency)}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
