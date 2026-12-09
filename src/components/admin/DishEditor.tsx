"use client";

import { useRef, useState } from "react";
import { Box, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { removeAssets, type AdminCategory, type AdminDish } from "@/lib/db/admin";
import { createClient } from "@/lib/supabase/browser";
import { dishSchema, type DishInput } from "@/lib/validators/admin";
import { cn } from "@/lib/utils";
import { AssetField } from "./AssetField";
import { Field, fieldErrors, inputClass } from "./fields";
import { ModelPreview } from "./ModelPreview";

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
  model_glb_url: string;
  model_usdz_url: string;
  width: string;
  height: string;
  depth: string;
};

function toForm(dish: AdminDish | null, categoryId: string): Form {
  const d = dish?.dimensions_cm as { width?: number; height?: number; depth?: number } | null | undefined;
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
    model_glb_url: dish?.model_glb_url ?? "",
    model_usdz_url: dish?.model_usdz_url ?? "",
    width: d?.width ? String(d.width) : "",
    height: d?.height ? String(d.height) : "",
    depth: d?.depth ? String(d.depth) : "",
  };
}

const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

function toInput(f: Form): { values?: DishInput; errors: Record<string, string> } {
  const dims = [f.width, f.height, f.depth];
  const filled = dims.filter((v) => v.trim() !== "").length;
  if (filled > 0 && filled < 3) return { errors: { dimensions_cm: "Completá ancho, alto y profundidad, o dejá los tres vacíos." } };

  const parsed = dishSchema.safeParse({
    category_id: f.category_id,
    name: f.name,
    description: f.description,
    price_cents: Math.round(num(f.price) * 100),
    image_url: f.image_url,
    model_glb_url: f.model_glb_url.trim() || null,
    model_usdz_url: f.model_usdz_url.trim() || null,
    dimensions_cm: filled ? { width: num(f.width), height: num(f.height), depth: num(f.depth) } : null,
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
    if (errors.dimensions_cm) errors.dimensions_cm = "Medidas en cm mayores a 0";
    return { errors };
  }
  if (parsed.data.model_usdz_url && !parsed.data.model_glb_url)
    return { errors: { model_glb_url: "El .usdz acompaña a un .glb: cargá primero el .glb." } };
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
            dropUnused([v.image_url, v.model_glb_url, v.model_usdz_url]);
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
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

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
          <AssetField onUploaded={onUploaded} kind="image" label="Foto · WebP, JPEG o PNG hasta 3 MB" value={form.image_url} onChange={(v) => set("image_url", v)} error={errors.image_url} />
        </div>
        <AssetField
          onUploaded={onUploaded}
          kind="glb"
          label="Modelo .glb"
          optional
          value={form.model_glb_url}
          onChange={(v) => {
            set("model_glb_url", v);
            setPreview(false);
          }}
          error={errors.model_glb_url}
        />
        <AssetField onUploaded={onUploaded} kind="usdz" label="Modelo .usdz (iOS)" optional value={form.model_usdz_url} onChange={(v) => set("model_usdz_url", v)} error={errors.model_usdz_url} />
        <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
          Modelos hasta 10 MB; a partir de 6 MB se avisa por peso. Sin .usdz, iOS genera la vista AR desde el .glb.
        </p>

        <fieldset className="grid gap-2 sm:col-span-2">
          <legend className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            Medidas reales del plato (cm) · escala 1:1 en AR
          </legend>
          <div className="grid grid-cols-3 gap-3">
            {(["width", "height", "depth"] as const).map((k) => (
              <input
                key={k}
                aria-label={{ width: "Ancho (cm)", height: "Alto (cm)", depth: "Profundidad (cm)" }[k]}
                placeholder={{ width: "Ancho", height: "Alto", depth: "Profundidad" }[k]}
                inputMode="decimal"
                value={form[k]}
                onChange={(e) => set(k, e.target.value)}
                className={cn(inputClass, "font-mono tnum")}
              />
            ))}
          </div>
          {errors.dimensions_cm && <span className="text-xs text-status-urgent-ink">{errors.dimensions_cm}</span>}
        </fieldset>

        {form.model_glb_url && (
          <div className="grid gap-3 sm:col-span-2">
            <button
              type="button"
              onClick={() => setPreview((p) => !p)}
              aria-expanded={preview}
              className="flex h-12 w-fit items-center gap-2 border border-border px-4 text-sm hover:border-foreground"
            >
              <Box aria-hidden strokeWidth={1.5} className="size-4" />
              {preview ? "Cerrar vista previa 3D" : "Ver vista previa 3D"}
            </button>
            {preview && <ModelPreview src={form.model_glb_url} alt={`Modelo 3D de ${form.name}`} />}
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
