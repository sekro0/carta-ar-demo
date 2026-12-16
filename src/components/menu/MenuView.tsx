"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { Dish, TableMenu } from "@/lib/db/menu";
import { cn } from "@/lib/utils";
import { DishRow } from "./DishRow";
import { DishDetailDrawer } from "./DishDetailDrawer";
import { DishPlatePreviewModal } from "./DishPlatePreviewModal";
import { BottomBar } from "./BottomBar";
import { CartDrawer } from "./CartDrawer";
import { PinSheet } from "./PinSheet";
import { CallSheet } from "./CallSheet";
import { SessionSync } from "./SessionSync";
import { useTableSession } from "@/stores/table-session";
import { serviceModeOf } from "@/lib/validators/admin";

type Props = { menu: TableMenu; initialPlateDishId: string | null };

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function MenuView({ menu, initialPlateDishId }: Props) {
  const { venue, table, categories, dishes } = menu;
  const isOpen = useTableSession((s) => s.isOpen);
  const setSession = useTableSession((s) => s.set);
  const dishesById = useMemo(() => new Map(dishes.map((d) => [d.id, d])), [dishes]);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(categories[0]?.id ?? null);
  const [detailDish, setDetailDish] = useState<Dish | null>(null);
  const [plateDish, setPlateDish] = useState<Dish | null>(
    () => dishes.find((d) => d.id === initialPlateDishId && d.plate_diameter_cm) ?? null,
  );

  const assisted = serviceModeOf(venue.service_mode) === "assisted";
  useEffect(() => setSession({ assisted, ...(assisted && { tableTab: "cart" }) }), [assisted, setSession]);

  const tags = useMemo(() => [...new Set(dishes.flatMap((d) => d.dietary_tags))].sort(), [dishes]);

  const sections = useMemo(() => {
    const q = normalize(query.trim());
    return categories
      .map((c) => ({
        ...c,
        dishes: dishes.filter(
          (d) =>
            d.category_id === c.id &&
            (!tag || d.dietary_tags.includes(tag)) &&
            (!q || normalize(`${d.name} ${d.description}`).includes(q)),
        ),
      }))
      .filter((s) => s.dishes.length > 0);
  }, [categories, dishes, query, tag]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible[0]) setActiveCategory(visible[0].target.id.replace("cat-", ""));
      },
      { rootMargin: "-120px 0px -65% 0px" },
    );
    document.querySelectorAll("section[id^='cat-']").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
    setTag(null);
  };

  const openPlate = (dish: Dish) => {
    setDetailDish(null);
    setPlateDish(dish);
  };

  return (
    <main className="pb-40">
      <SessionSync />
      <header className="px-5 pt-9 pb-7">
        <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          <span>
            {table.label} <span aria-hidden>·</span> {table.zone}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn("size-1.5 rounded-full", isOpen ? "bg-status-ok" : "bg-muted-foreground/50")}
            />
            {isOpen ? "Mesa abierta" : "Solo lectura"}
          </span>
        </div>
        <h1 className="mt-5 font-display text-[2.75rem] leading-[0.95] tracking-[-0.01em] text-balance">
          {venue.venue_name}
        </h1>
        <p className="mt-2 font-display text-lg italic text-muted-foreground">{venue.venue_subtitle}</p>
      </header>

      <nav
        aria-label="Categorías"
        className="sticky top-0 z-20 border-y border-border bg-background"
      >
        {searchOpen ? (
          <div className="px-5 py-2.5">
            <div className="flex items-center gap-3">
              <Search aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-muted-foreground" />
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar un plato o ingrediente"
                aria-label="Buscar en la carta"
                className="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground/70"
              />
              <button
                type="button"
                onClick={closeSearch}
                aria-label="Cerrar búsqueda"
                className="-mr-2 grid size-10 place-items-center text-muted-foreground active:scale-95"
              >
                <X strokeWidth={1.5} className="size-[18px]" />
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pt-1 pb-1 [scrollbar-width:none]">
                {tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tag === t}
                    onClick={() => setTag(tag === t ? null : t)}
                    className={cn(
                      "h-8 shrink-0 border px-3 text-xs transition-colors",
                      tag === t
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-stretch">
            <ul className="flex min-w-0 flex-1 gap-6 overflow-x-auto px-5 [scrollbar-width:none]">
              {categories.map((c) => (
                <li key={c.id} className="shrink-0">
                  <a
                    href={`#cat-${c.id}`}
                    aria-current={activeCategory === c.id ? "true" : undefined}
                    className={cn(
                      "relative flex h-12 items-center text-sm transition-colors",
                      activeCategory === c.id ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {c.name}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-0 bottom-0 h-px origin-left bg-primary transition-transform",
                        activeCategory === c.id ? "scale-x-100" : "scale-x-0",
                      )}
                    />
                  </a>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar en la carta"
              className="grid w-12 shrink-0 place-items-center border-l border-border text-muted-foreground active:scale-95"
            >
              <Search strokeWidth={1.5} className="size-[18px]" />
            </button>
          </div>
        )}
      </nav>

      {sections.length === 0 ? (
        <div className="px-5 py-16">
          <p className="font-display text-2xl">Sin coincidencias</p>
          <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-muted-foreground">
            Probá con otro ingrediente o quitá el filtro para ver la carta completa.
          </p>
        </div>
      ) : (
        sections.map((section, index) => (
          <section key={section.id} id={`cat-${section.id}`} className="scroll-mt-14 px-5 pt-10">
            <h2 className="flex items-baseline gap-3 border-b border-foreground pb-2">
              <span className="font-mono text-[11px] text-muted-foreground tnum">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="font-display text-[1.9rem] leading-none">{section.name}</span>
            </h2>
            <ul className="divide-y divide-border">
              {section.dishes.map((dish) => (
                <li key={dish.id}>
                  <DishRow dish={dish} currency={venue.currency_symbol} onSelect={() => setDetailDish(dish)} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <DishDetailDrawer
        dish={detailDish && (dishesById.get(detailDish.id) ?? null)}
        currency={venue.currency_symbol}
        onClose={() => setDetailDish(null)}
        onOpenPlate={openPlate}
      />
      <BottomBar dishesById={dishesById} currency={venue.currency_symbol} />
      <CartDrawer dishesById={dishesById} currency={venue.currency_symbol} />
      <PinSheet />
      <CallSheet />
      <DishPlatePreviewModal
        dish={plateDish}
        tableCode={table.code}
        currency={venue.currency_symbol}
        onClose={() => {
          setDetailDish(plateDish);
          setPlateDish(null);
        }}
        onNeedPin={() => {
          setPlateDish(null);
          setSession({ pinOpen: true });
        }}
      />
    </main>
  );
}
