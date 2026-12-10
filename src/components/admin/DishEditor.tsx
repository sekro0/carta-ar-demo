"use client";

import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { removeAssets, type AdminCategory, type AdminDish } from "@/lib/db/admin";
import { createClient } from "@/lib/supabase/browser";
import { dishSchema, type DishInput } from "@/lib/validators/admin";
import { cn } from "@/lib/utils";
import { AssetField } from "./AssetField";
import { Field, fieldErrors, inputClass } from "./fields";
import { PlateScaleReference } from "@/components/menu/PlateScaleReference";

type Form = {
  name: string;
  category_id: string;
  description: string;
  price: string;
  prep_time_min: string;
  sort_order: string;
  tags: string;
  is_available: boolean;
  image_url: string;
  topdown_image_url: string;
  plate_diameter_cm: string;
  portion_label: string;
};

function toForm(dish: AdminDish | null, categoryId: string): Form {
  return {
    name: dish?.name ?? "",
    category_id: dish?.category_id ?? categoryId,
    description: dish?.description ?? "",
    price: dish ? String(dish.price_cents / 100) : "",
    prep_time_min: String(dish?.prep_time_min ?? 10),
    sort_order: String(dish?.sort_order ?? 0),
    tags: dish?.dietary_tags.join(", ") ?? "",
    is_available: dish?.is_available ?? true,
    image_url: dish?.image_url ?? "",
    topdown_image_url: dish?.topdown_image_url ?? "",
    plate_diameter_cm: dish?.plate_diameter_cm ? String(dish.plate_diameter_cm) : "",
    portion_label: dish?.portion_label ?? "",
  };
}

const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

function toInput(f: Form): { values?: DishInput; errors: Record<string, string> } {
  const parsed = dishSchema.safeParse({
    category_id: f.category_id,
    name: f.name,
    description: f.description,
    price_cents: Math.round(num(f.price) * 100),
    image_url: f.image_url,
    topdown_image_url: f.topdown_image_url.trim() || null,
    plate_diameter_cm: f.plate_diameter_cm.trim() ? num(f.plate_diameter_cm) : null,
    portion_label: f.portion_label.trim() || null,
    dietary_tags: f.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    prep_time_min: num(f.prep_time_min),
    is_available: f.is_available,
    sort_order: num(f.sort_order),
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error.issues);
    if (errors.price_cents) errors.price_cents = "Precio inválido";
    if (errors.plate_diameter_cm) errors.plate_diameter_cm = "Diámetro entero entre 8 y 60 cm";
    return { errors };
  }
  if (parsed.data.topdown_image_url && !parsed.data.plate_diameter_cm)
    return { errors: { plate_diameter_cm: "Cargá el diámetro real del plato para mostrar la foto cenital." } };
  return { values: parsed.data, errors: {} };
}

type Props = {
  dish: AdminDish | null;
  categories: AdminCategory[];
  defaultCategoryId: string;
  onClose: () => void;
  onSave: (id: string | null, values: DishInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
};

export function DishEditor(props: Props) {
  // Archivos subidos en esta edición: los que no terminen guardados en el plato se borran de Storage.
  const uploaded = useRef(new Set<string>());
  const dropUnused = (keep: (string | null)[] = []) => {
    const orphans = [...uploaded.current].filter((url) => !keep.includes(url));
    uploaded.current.clear();
    // best effort: si falla queda un archivo sin referencia en Storage, la carta no se ve afectada
    if (orphans.length) void removeAssets(createClient(), orphans).catch(() => {});
  };
  const cancel = () => {
    dropUnused();
    props.onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && cancel()}>
      <DialogContent
        showCloseButton={false}
        className="theme-console flex max-h-[92dvh] w-full flex-col gap-0 border border-border bg-card p-0 text-sm text-foreground sm:max-w-3xl"
      >
        <EditorBody
          {...props}
          onClose={cancel}
          onUploaded={(url) => uploaded.current.add(url)}
          onSaved={(v) => {
            dropUnused([v.image_url, v.topdown_image_url]);
            props.onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function EditorBody({
  dish,
  categories,
  defaultCategoryId,
  onClose,
  onSave,
  onDelete,
  onUploaded,
  onSaved,
}: Props & { onUploaded: (url: string) => void; onSaved: (values: DishInput) => void }) {
  const [form, setForm] = useState(() => toForm(dish, defaultCategoryId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const typed = num(form.plate_diameter_cm);
  const previewDiameter = Number.isInteger(typed) && typed >= 8 && typed <= 60 ? typed : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { values, errors } = toInput(form);
    setErrors(errors);
    if (!values) return;
    setSaving(true);
    if (await onSave(dish?.id ?? null, values)) onSaved(values);
    setSaving(false);
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border p-5">
        <DialogTitle className="font-sans text-xl font-semibold">{dish ? `Editar ${dish.name}` : "Nuevo plato"}</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">
          Los cambios se ven en la carta de todas las mesas apenas guardás.
        </DialogDescription>
      </div>

      <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 sm:grid-cols-2">
        <Field label="Nombre" error={errors.name}>
          <input value={form.name} onChange={(e) => set("name", e.target.value)} className={inputClass} />
        </Field>
        <Field label="Categoría" error={errors.category_id}>
          <select value={form.category_id} onChange={(e) => set("category_id", e.target.value)} className={inputClass}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Descripción" error={errors.description} className="sm:col-span-2">
          <textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            rows={3}
            className={cn(inputClass, "h-auto py-2.5")}
          />
        </Field>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <Field label="Precio" error={errors.price_cents}>
            <input inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
          </Field>
          <Field label="Preparación (min)" error={errors.prep_time_min}>
            <input inputMode="numeric" value={form.prep_time_min} onChange={(e) => set("prep_time_min", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
          </Field>
          <Field label="Orden" error={errors.sort_order}>
            <input inputMode="numeric" value={form.sort_order} onChange={(e) => set("sort_order", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
          </Field>
        </div>
        <Field label="Etiquetas" hint="Separadas por coma: Sin TACC, Vegetariano" error={errors.dietary_tags} className="sm:col-span-2">
          <input value={form.tags} onChange={(e) => set("tags", e.target.value)} className={inputClass} />
        </Field>

        <div className="sm:col-span-2">
          <AssetField onUploaded={onUploaded} name="image" label="Foto de carta · WebP, JPEG o PNG hasta 4 MB" value={form.image_url} onChange={(v) => set("image_url", v)} error={errors.image_url} />
        </div>
        <div className="sm:col-span-2">
          <AssetField
            onUploaded={onUploaded}
            name="topdown"
            label="Foto cenital (desde arriba, ideal PNG sin fondo o circular)"
            optional
            value={form.topdown_image_url}
            onChange={(v) => set("topdown_image_url", v)}
            error={errors.topdown_image_url}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Tomada a 90°, recortada al borde del plato: el borde de la foto se toma como el borde del plato real.
          </p>
        </div>
        <Field label="Diámetro real del plato (cm)" hint="Medido de borde a borde, ej: 26" error={errors.plate_diameter_cm}>
          <input inputMode="numeric" value={form.plate_diameter_cm} onChange={(e) => set("plate_diameter_cm", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
        </Field>
        <Field label="Porción / peso" hint="Ej: 350 g · Para 1 persona" error={errors.portion_label}>
          <input value={form.portion_label} maxLength={60} onChange={(e) => set("portion_label", e.target.value)} className={inputClass} />
        </Field>

        {previewDiameter && (form.topdown_image_url || form.image_url) && (
          <div className="grid gap-2 sm:col-span-2" data-testid="plate-preview">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Vista previa · proporción real
            </span>
            <PlateScaleReference
              imageUrl={form.topdown_image_url || form.image_url}
              diameterCm={previewDiameter}
              name={form.name || "Plato"}
              className="w-full border border-border"
            />
          </div>
        )}

        <label className="flex h-12 items-center gap-3 sm:col-span-2">
          <input type="checkbox" checked={form.is_available} onChange={(e) => set("is_available", e.target.checked)} className="size-5 accent-[#2E8B57]" />
          <span>Disponible para pedir</span>
        </label>
      </div>

      <div className="flex items-center gap-2 border-t border-border p-5">
        {dish &&
          (confirmDelete ? (
            <button
              type="button"
              onClick={async () => {
                if (await onDelete(dish.id)) onClose();
                else setConfirmDelete(false);
              }}
              className="flex h-12 items-center gap-2 bg-status-urgent px-4 text-sm font-semibold text-white"
            >
              <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
              Confirmar borrado
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex h-12 items-center gap-2 px-3 text-sm text-muted-foreground hover:text-status-urgent-ink"
            >
              <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
              Borrar plato
            </button>
          ))}
        <button type="button" onClick={onClose} className="ml-auto h-12 border border-border px-5 text-sm font-semibold">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="h-12 bg-foreground px-6 text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-50">
          {saving ? "Guardando" : "Guardar plato"}
        </button>
      </div>
    </form>
  );
}
