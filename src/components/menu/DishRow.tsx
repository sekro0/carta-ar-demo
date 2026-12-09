import Image from "next/image";
import { Box } from "lucide-react";
import type { Dish } from "@/lib/db/menu";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = { dish: Dish; currency: string; onSelect: () => void };

export function DishRow({ dish, currency, onSelect }: Props) {
  const soldOut = !dish.is_available;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="grid w-full grid-cols-[1fr_96px] gap-4 py-5 text-left transition-[background-color,transform] duration-150 active:scale-[0.99] active:bg-muted/50"
    >
      <span className={cn("flex min-w-0 flex-col", soldOut && "opacity-55")}>
        <span className="font-display text-[1.3rem] leading-tight">{dish.name}</span>
        <span className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
          {dish.description}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-3">
          <span className="font-mono text-sm tnum">{formatPrice(dish.price_cents, currency)}</span>
          {soldOut ? (
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-status-urgent">Agotado</span>
          ) : (
            dish.dietary_tags.map((t) => (
              <span key={t} className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {t}
              </span>
            ))
          )}
        </span>
      </span>
      <span className="relative size-24 overflow-hidden bg-muted">
        <Image
          src={dish.image_url}
          alt={dish.name}
          fill
          sizes="96px"
          className={cn("object-cover", soldOut && "grayscale")}
        />
        {dish.model_glb_url && (
          <span className="absolute bottom-0 left-0 flex items-center gap-1 bg-background px-1.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em]">
            <Box aria-hidden strokeWidth={1.5} className="size-3" />
            3D
          </span>
        )}
      </span>
    </button>
  );
}
