"use client";

import { useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Search } from "lucide-react";
import {
  deleteCategory,
  reorder,
  saveCategory,
  saveDish,
  deleteDish,
  setDishAvailable,
  type AdminCategory,
  type AdminData,
  type AdminDish,
} from "@/lib/db/admin";
import { categorySchema } from "@/lib/validators/admin";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DishEditor } from "./DishEditor";
import { ConfirmDelete, MoveButtons, PanelTitle, inputClass, moved } from "./fields";
import type { Run } from "./AdminBoard";

export type MenuFilter = "all" | "soldout" | "noplate";
export type MenuStart = { filter: MenuFilter; create?: boolean };

const FILTERS: { id: MenuFilter; label: string; test: (d: AdminDish) => boolean }[] = [
  { id: "all", label: "Todos", test: () => true },
  { id: "soldout", label: "Agotados", test: (d) => !d.is_available },
  { id: "noplate", label: "Sin \"Ver en tu plato\"", test: (d) => !d.plate_diameter_cm },
];

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function MenuTab({ data, run, start }: { data: AdminData; run: Run; start: MenuStart }) {
  const [editing, setEditing] = useState<{ dish: AdminDish | null; categoryId: string } | null>(() =>
    start.create && data.categories[0] ? { dish: null, categoryId: data.categories[0].id } : null,
  );
  const [filter, setFilter] = useState<MenuFilter>(start.filter);
  const [query, setQuery] = useState("");

  const test = FILTERS.find((f) => f.id === filter)!.test;
  const q = normalize(query.trim());
  const visible = data.dishes.filter((d) => test(d) && (!q || normalize(`${d.name} ${d.description}`).includes(q)));
  const narrowed = filter !== "all" || Boolean(q);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Categories categories={data.categories} dishes={data.dishes} run={run} />

      <section aria-labelledby="dishes-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
        <PanelTitle
          aside={
            <button
              type="button"
              disabled={!data.categories.length}
              onClick={() => setEditing({ dish: null, categoryId: data.categories[0]?.id ?? "" })}
              className="flex h-12 items-center gap-2 bg-foreground px-5 text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-50"
            >
              <Plus aria-hidden strokeWidth={1.5} className="size-4" />
              Nuevo plato
            </button>
          }
        >
          <span id="dishes-title">Platos</span> <span className="font-mono text-foreground tnum">{data.dishes.length}</span>
        </PanelTitle>

        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">Buscar plato</span>
            <Search aria-hidden strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre o descripción"
              className={cn(inputClass, "pl-9")}
            />
          </label>
          <div role="radiogroup" aria-label="Filtrar platos" className="flex border border-border">
            {FILTERS.map((f) => {
              const count = data.dishes.filter(f.test).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "flex h-12 items-center gap-2 px-3 text-sm transition-colors duration-150",
                    filter === f.id ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                  <span className="font-mono text-xs tnum">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {!data.categories.length && (
          <p className="border border-dashed border-border p-6 text-sm text-muted-foreground">
            Empezá creando una categoría (por ejemplo &quot;Entradas&quot;) en la columna de la izquierda. Después vas a poder cargar sus platos.
          </p>
        )}
        {narrowed && !visible.length && (
          <p className="border border-dashed border-border p-6 text-sm text-muted-foreground">Ningún plato coincide con la búsqueda.</p>
        )}

        {data.categories.map((c) => {
          const all = data.dishes.filter((d) => d.category_id === c.id);
          const dishes = all.filter((d) => visible.includes(d));
          if (narrowed && !dishes.length) return null;
          return (
            <div key={c.id}>
              <div className="flex items-center gap-3">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{c.name}</h3>
                {!c.is_active && <span className="border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">Oculta en la carta</span>}
                <button
                  type="button"
                  onClick={() => setEditing({ dish: null, categoryId: c.id })}
                  className="ml-auto flex h-10 items-center gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Plus aria-hidden strokeWidth={1.5} className="size-3.5" />
                  Agregar en {c.name}
                </button>
              </div>
              {dishes.length ? (
                <ul className="mt-1 divide-y divide-border border border-border bg-card">
                  {dishes.map((d) => (
                    <DishLine
                      key={d.id}
                      dish={d}
                      currency={data.venue.currency_symbol}
                      run={run}
                      onEdit={() => setEditing({ dish: d, categoryId: c.id })}
                      move={
                        narrowed
                          ? undefined
                          : {
                              first: d.id === all[0]?.id,
                              last: d.id === all.at(-1)?.id,
                              onMove: (delta) => run((db) => reorder(db, "menu_items", moved(all, d.id, delta))),
                            }
                      }
                    />
                  ))}
                </ul>
              ) : (
                <p className="mt-1 border border-dashed border-border p-4 text-sm text-muted-foreground">Sin platos todavía.</p>
              )}
            </div>
          );
        })}
      </section>

      {editing && (
        <DishEditor
          dish={editing.dish}
          categories={data.categories}
          defaultCategoryId={editing.categoryId}
          nextSortOrder={data.dishes.filter((d) => d.category_id === editing.categoryId).length}
          currency={data.venue.currency_symbol}
          knownTags={[...new Set(data.dishes.flatMap((d) => d.dietary_tags))]}
          onClose={() => setEditing(null)}
          onSave={(id, values) => run((db) => saveDish(db, id, values), id ? "Plato actualizado" : "Plato creado")}
          onDelete={(id) => run((db) => deleteDish(db, id), "Plato borrado")}
        />
      )}
    </div>
  );
}

type Move = { first: boolean; last: boolean; onMove: (delta: -1 | 1) => void };

function DishLine({ dish, currency, run, onEdit, move }: { dish: AdminDish; currency: string; run: Run; onEdit: () => void; move?: Move }) {
  const [busy, setBusy] = useState(false);
  return (
    <li data-testid="admin-dish" data-name={dish.name} className="flex items-center gap-3 p-2 sm:gap-4 sm:p-3">
      {move && <MoveButtons label={dish.name} {...move} />}
      <button type="button" onClick={onEdit} className="group flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4">
        {dish.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de asset cargado por el admin
          <img src={dish.image_url} alt="" className={cn("size-12 shrink-0 object-cover", !dish.is_available && "opacity-40 grayscale")} />
        ) : (
          <span className="size-12 shrink-0 border border-dashed border-border" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium group-hover:underline">{dish.name}</span>
          <span className="flex flex-wrap items-center gap-x-3 font-mono text-xs text-muted-foreground tnum">
            {formatPrice(dish.price_cents, currency)}
            {dish.plate_diameter_cm ? <span>Ø {dish.plate_diameter_cm} cm</span> : <span className="text-status-warn">Sin diámetro</span>}
          </span>
        </span>
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={dish.is_available}
        aria-label={`Disponibilidad de ${dish.name}`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await run((db) => setDishAvailable(db, dish.id, !dish.is_available), dish.is_available ? `${dish.name}: agotado` : `${dish.name}: disponible`);
          setBusy(false);
        }}
        className={cn(
          "flex h-12 w-12 shrink-0 items-center justify-center gap-2.5 border px-3 text-sm font-semibold transition-colors duration-150 disabled:opacity-60 sm:w-36 sm:justify-start",
          dish.is_available ? "border-status-ok text-status-ok-ink" : "border-status-urgent text-status-urgent-ink",
        )}
      >
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", dish.is_available ? "bg-status-ok" : "bg-status-urgent")} />
        <span className="sr-only sm:not-sr-only">{dish.is_available ? "Disponible" : "Agotado"}</span>
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Editar ${dish.name}`}
        className="hidden size-12 shrink-0 place-items-center border border-border hover:border-foreground sm:grid"
      >
        <Pencil aria-hidden strokeWidth={1.5} className="size-4" />
      </button>
    </li>
  );
}

function Categories({ categories, dishes, run }: { categories: AdminCategory[]; dishes: AdminDish[]; run: Run }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = categorySchema.safeParse({ name, sort_order: categories.length, is_active: true });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Nombre inválido");
    setError(null);
    if (await run((db) => saveCategory(db, null, parsed.data), "Categoría creada")) setName("");
  };

  return (
    <section aria-labelledby="cats-title" className="grid content-start gap-4">
      <PanelTitle>
        <span id="cats-title">Categorías</span>
      </PanelTitle>
      <p className="text-xs text-muted-foreground">Tocá el nombre para renombrarla. Las flechas cambian el orden en la carta.</p>
      {categories.length > 0 && (
        <ul className="divide-y divide-border border border-border bg-card">
          {categories.map((c, i) => (
            <CategoryLine
              key={c.id}
              category={c}
              count={dishes.filter((d) => d.category_id === c.id).length}
              run={run}
              move={{
                first: i === 0,
                last: i === categories.length - 1,
                onMove: (delta) => run((db) => reorder(db, "categories", moved(categories, c.id, delta))),
              }}
            />
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-2">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nueva categoría, ej: Postres"
            aria-label="Nombre de la nueva categoría"
            className={inputClass}
          />
          <button type="submit" aria-label="Agregar categoría" className="grid size-12 shrink-0 place-items-center bg-foreground text-background">
            <Plus aria-hidden strokeWidth={1.5} className="size-4" />
          </button>
        </div>
        {error && <p className="text-xs text-status-urgent-ink">{error}</p>}
      </form>
    </section>
  );
}

function CategoryLine({ category, count, run, move }: { category: AdminCategory; count: number; run: Run; move: Move }) {
  const [name, setName] = useState(category.name);
  const dirty = name.trim() !== category.name;

  const rename = async () => {
    const parsed = categorySchema.shape.name.safeParse(name);
    if (!parsed.success) return setName(category.name);
    await run((db) => saveCategory(db, category.id, { name: parsed.data }), "Categoría renombrada");
  };

  return (
    <li className="flex items-center gap-1 p-1.5">
      <MoveButtons label={category.name} {...move} />
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => dirty && void rename()}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label={`Nombre de la categoría ${category.name}`}
        className={cn(inputClass, "h-11 min-w-0 border-transparent bg-transparent px-2 hover:border-border", !category.is_active && "text-muted-foreground")}
      />
      <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground tnum" title={`${count} platos`}>
        {count}
      </span>
      <button
        type="button"
        onClick={() =>
          run(
            (db) => saveCategory(db, category.id, { name: category.name, is_active: !category.is_active }),
            category.is_active ? `${category.name} oculta en la carta` : `${category.name} visible en la carta`,
          )
        }
        aria-label={category.is_active ? `Ocultar ${category.name} de la carta` : `Mostrar ${category.name} en la carta`}
        title={category.is_active ? "Visible en la carta" : "Oculta en la carta"}
        className="grid size-11 shrink-0 place-items-center text-muted-foreground hover:text-foreground"
      >
        {category.is_active ? <Eye aria-hidden strokeWidth={1.5} className="size-4" /> : <EyeOff aria-hidden strokeWidth={1.5} className="size-4 text-status-warn" />}
      </button>
      <ConfirmDelete
        label={category.name}
        disabledReason={count > 0 ? "Tiene platos: movelos o borralos antes" : undefined}
        onConfirm={() => run((db) => deleteCategory(db, category.id), "Categoría borrada")}
      />
    </li>
  );
}
