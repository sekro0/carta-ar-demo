"use client";

import { useState } from "react";
import { Box, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteCategory,
  deleteDish,
  saveCategory,
  saveDish,
  setDishAvailable,
  type AdminCategory,
  type AdminData,
  type AdminDish,
} from "@/lib/db/admin";
import { categorySchema } from "@/lib/validators/admin";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DishEditor } from "./DishEditor";
import { PanelTitle, inputClass } from "./fields";
import type { Run } from "./AdminBoard";

export function MenuTab({ data, run }: { data: AdminData; run: Run }) {
  const [editing, setEditing] = useState<AdminDish | "new" | null>(null);
  const firstCategory = data.categories[0]?.id ?? "";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Categories categories={data.categories} dishes={data.dishes} run={run} />

      <section aria-labelledby="dishes-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
        <PanelTitle
          aside={
            <button
              type="button"
              disabled={!firstCategory}
              onClick={() => setEditing("new")}
              className="flex h-12 items-center gap-2 bg-foreground px-5 text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-50"
            >
              <Plus aria-hidden strokeWidth={1.5} className="size-4" />
              Nuevo plato
            </button>
          }
        >
          <span id="dishes-title">Platos</span> <span className="font-mono text-foreground tnum">{data.dishes.length}</span>
        </PanelTitle>

        {data.categories.map((c) => {
          const dishes = data.dishes.filter((d) => d.category_id === c.id);
          if (!dishes.length) return null;
          return (
            <div key={c.id}>
              <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{c.name}</h3>
              <ul className="mt-2 divide-y divide-border border border-border bg-card">
                {dishes.map((d) => (
                  <DishLine key={d.id} dish={d} currency={data.venue.currency_symbol} run={run} onEdit={() => setEditing(d)} />
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {editing && (
        <DishEditor
          dish={editing === "new" ? null : editing}
          categories={data.categories}
          defaultCategoryId={firstCategory}
          onClose={() => setEditing(null)}
          onSave={(id, values) => run((db) => saveDish(db, id, values), id ? "Plato actualizado" : "Plato creado")}
          onDelete={(id) => run((db) => deleteDish(db, id), "Plato borrado")}
        />
      )}
    </div>
  );
}

function DishLine({ dish, currency, run, onEdit }: { dish: AdminDish; currency: string; run: Run; onEdit: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <li data-testid="admin-dish" data-name={dish.name} className="flex items-center gap-4 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de asset cargado por el admin */}
      <img src={dish.image_url} alt="" className="size-12 shrink-0 object-cover" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{dish.name}</p>
        <p className="flex items-center gap-3 font-mono text-xs text-muted-foreground tnum">
          {formatPrice(dish.price_cents, currency)}
          {dish.model_glb_url && (
            <span className="flex items-center gap-1 uppercase tracking-[0.12em]">
              <Box aria-hidden strokeWidth={1.5} className="size-3.5" />
              3D
            </span>
          )}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={dish.is_available}
        aria-label={`Disponibilidad de ${dish.name}`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await run((db) => setDishAvailable(db, dish.id, !dish.is_available));
          setBusy(false);
        }}
        className={cn(
          "flex h-12 w-36 shrink-0 items-center gap-2.5 border px-3 text-sm font-semibold transition-colors duration-150 disabled:opacity-60",
          dish.is_available ? "border-status-ok text-status-ok-ink" : "border-status-urgent text-status-urgent-ink",
        )}
      >
        <span aria-hidden className={cn("size-2.5 rounded-full", dish.is_available ? "bg-status-ok" : "bg-status-urgent")} />
        {dish.is_available ? "Disponible" : "Agotado"}
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Editar ${dish.name}`}
        className="grid size-12 shrink-0 place-items-center border border-border hover:border-foreground"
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
      <ul className="divide-y divide-border border border-border bg-card">
        {categories.map((c) => (
          <CategoryLine key={c.id} category={c} count={dishes.filter((d) => d.category_id === c.id).length} run={run} />
        ))}
      </ul>
      <form onSubmit={add} className="grid gap-2">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nueva categoría"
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

function CategoryLine({ category, count, run }: { category: AdminCategory; count: number; run: Run }) {
  const [name, setName] = useState(category.name);
  const dirty = name.trim() !== category.name;

  const rename = async () => {
    const parsed = categorySchema.shape.name.safeParse(name);
    if (!parsed.success) return setName(category.name);
    await run((db) => saveCategory(db, category.id, { name: parsed.data }), "Categoría renombrada");
  };

  return (
    <li className="flex items-center gap-2 p-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => dirty && void rename()}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label={`Nombre de la categoría ${category.name}`}
        className={cn(inputClass, "border-transparent bg-transparent", !category.is_active && "text-muted-foreground line-through")}
      />
      <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground tnum">{count}</span>
      <button
        type="button"
        onClick={() => run((db) => saveCategory(db, category.id, { name: category.name, is_active: !category.is_active }))}
        aria-label={category.is_active ? `Ocultar ${category.name} de la carta` : `Mostrar ${category.name} en la carta`}
        className="grid size-12 shrink-0 place-items-center text-muted-foreground hover:text-foreground"
      >
        {category.is_active ? <Eye aria-hidden strokeWidth={1.5} className="size-4" /> : <EyeOff aria-hidden strokeWidth={1.5} className="size-4" />}
      </button>
      <button
        type="button"
        disabled={count > 0}
        title={count > 0 ? "Tiene platos" : undefined}
        onClick={() => run((db) => deleteCategory(db, category.id), "Categoría borrada")}
        aria-label={`Borrar ${category.name}`}
        className="grid size-12 shrink-0 place-items-center text-muted-foreground hover:text-status-urgent-ink disabled:opacity-30"
      >
        <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
      </button>
    </li>
  );
}
