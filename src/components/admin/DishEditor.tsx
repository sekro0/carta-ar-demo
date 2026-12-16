"use client";

import { useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { removeAssets, type AdminCategory, type AdminDish } from "@/lib/db/admin";
import { createClient } from "@/lib/supabase/browser";
import { dishSchema, type DishInput } from "@/lib/validators/admin";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AssetField } from "./AssetField";
import { Field, fieldErrors, inputClass } from "./fields";
import { PlateScaleReference } from "@/components/menu/PlateScaleReference";

const SUGGESTED_TAGS = ["Sin TACC", "Vegetariano", "Vegano", "Sin lactosa", "Picante", "Para compartir"];

type Form = {
  name: string;
  category_id: string;
  description: string;
  price: string;
  prep_time_min: string;
  sort_order: number;
  tags: string[];
  is_available: boolean;
  image_url: string;
  topdown_image_url: string;
  plate_diameter_cm: string;
  portion_label: string;
};

function toForm(dish: AdminDish | null, categoryId: string, sortOrder: number): Form {
  return {
    name: dish?.name ?? "",
    category_id: dish?.category_id ?? categoryId,
    description: dish?.description ?? "",
    price: dish ? String(dish.price_cents / 100) : "",
    prep_time_min: String(dish?.prep_time_min ?? 10),
    sort_order: dish?.sort_order ?? sortOrder,
    tags: dish?.dietary_tags ?? [],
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
    dietary_tags: f.tags,
    prep_time_min: num(f.prep_time_min),
    is_available: f.is_available,
    sort_order: f.sort_order,
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error.issues);
    if (errors.price_cents) errors.price_cents = "Ingresá el precio, ej: 12500";
    if (errors.prep_time_min) errors.prep_time_min = "Minutos entre 0 y 240";
    if (errors.image_url) errors.image_url = "Subí una foto para la carta";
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
  nextSortOrder: number;
  currency: string;
  knownTags: string[];
  onClose: () => void;
  onSave: (id: string | null, values: DishInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
};

export function DishEditor({ dish, categories, defaultCategoryId, nextSortOrder, currency, knownTags, onClose, onSave, onDelete }: Props) {
  const [initial] = useState(() => toForm(dish, defaultCategoryId, nextSortOrder));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "discard" | null>(null);
  const [newTag, setNewTag] = useState("");
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  // Archivos subidos en esta edición: los que no terminen guardados en el plato se borran de Storage.
  const uploaded = useRef(new Set<string>());
  const dropUnused = (keep: (string | null)[] = []) => {
    const orphans = [...uploaded.current].filter((url) => !keep.includes(url));
    uploaded.current.clear();
    // best effort: si falla queda un archivo sin referencia en Storage, la carta no se ve afectada
    if (orphans.length) void removeAssets(createClient(), orphans).catch(() => {});
  };
  const discard = () => {
    dropUnused();
    onClose();
  };
  const requestClose = () => (dirty ? setConfirm("discard") : discard());

  const typed = num(form.plate_diameter_cm);
  const previewDiameter = Number.isInteger(typed) && typed >= 8 && typed <= 60 ? typed : null;
  const price = num(form.price);
  const tagOptions = [...new Set([...SUGGESTED_TAGS, ...knownTags, ...form.tags])];
  const toggleTag = (t: string) => set("tags", form.tags.includes(t) ? form.tags.filter((x) => x !== t) : [...form.tags, t]);
  const addTag = () => {
    const t = newTag.trim();
    if (t && t.length <= 30 && !form.tags.includes(t)) set("tags", [...form.tags, t]);
    setNewTag("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { values, errors } = toInput(form);
    setErrors(errors);
    if (!values) return;
    setSaving(true);
    if (await onSave(dish?.id ?? null, values)) {
      dropUnused([values.image_url, values.topdown_image_url]);
      onClose();
    }
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && requestClose()}>
      <DialogContent
        showCloseButton={false}
        className="theme-console flex max-h-[92dvh] w-full flex-col gap-0 border border-border bg-card p-0 text-sm text-foreground sm:max-w-3xl"
      >
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-start gap-3 border-b border-border p-5">
            <div className="flex-1">
              <DialogTitle className="font-sans text-xl font-semibold">{dish ? `Editar ${dish.name}` : "Nuevo plato"}</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                Los cambios se ven en la carta de todas las mesas apenas guardás.
              </DialogDescription>
            </div>
            <button type="button" aria-label="Cerrar" onClick={requestClose} className="grid size-11 shrink-0 place-items-center border border-border hover:border-foreground">
              <X aria-hidden strokeWidth={1.5} className="size-4" />
            </button>
          </div>

          <div className="grid min-h-0 flex-1 content-start gap-8 overflow-y-auto p-5">
            <Section title="1 · Datos del plato">
              <Field label="Nombre" error={errors.name}>
                <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Ej: Milanesa napolitana" className={inputClass} />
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
              <Field label="Descripción" hint="Ingredientes o cómo se sirve. Aparece en la ficha del plato." error={errors.description} className="sm:col-span-2">
                <textarea
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  rows={3}
                  maxLength={400}
                  className={cn(inputClass, "h-auto py-2.5")}
                />
              </Field>
              <Field
                label="Precio"
                hint={Number.isFinite(price) && price > 0 ? `Se muestra como ${formatPrice(Math.round(price * 100), currency)}` : "Sin puntos de miles, ej: 12500"}
                error={errors.price_cents}
              >
                <input inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
              </Field>
              <Field label="Preparación (min)" hint="Ayuda a cocina a priorizar" error={errors.prep_time_min}>
                <input inputMode="numeric" value={form.prep_time_min} onChange={(e) => set("prep_time_min", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
              </Field>
              <div className="grid gap-2 sm:col-span-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Etiquetas</span>
                <div className="flex flex-wrap gap-2">
                  {tagOptions.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={form.tags.includes(t)}
                      onClick={() => toggleTag(t)}
                      className={cn(
                        "h-10 border px-3 text-sm transition-colors duration-150",
                        form.tags.includes(t) ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                  <span className="flex">
                    <input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTag();
                        }
                      }}
                      maxLength={30}
                      placeholder="Otra etiqueta"
                      aria-label="Nueva etiqueta"
                      className={cn(inputClass, "h-10 w-36")}
                    />
                    <button type="button" onClick={addTag} aria-label="Agregar etiqueta" className="grid size-10 shrink-0 place-items-center border border-l-0 border-border">
                      <Plus aria-hidden strokeWidth={1.5} className="size-4" />
                    </button>
                  </span>
                </div>
                {errors.dietary_tags && <span className="text-xs text-status-urgent-ink">Hasta 8 etiquetas</span>}
              </div>
              <label className="flex min-h-12 items-center gap-3 border border-border px-4 py-3 sm:col-span-2">
                <input type="checkbox" checked={form.is_available} onChange={(e) => set("is_available", e.target.checked)} className="size-5 accent-[#2E8B57]" />
                <span>
                  <span className="block font-medium">Disponible para pedir</span>
                  <span className="block text-xs text-muted-foreground">Destildalo si se terminó: el plato se sigue viendo pero no se puede pedir.</span>
                </span>
              </label>
            </Section>

            <Section title="2 · Foto de carta">
              <div className="sm:col-span-2">
                <AssetField
                  onUploaded={(url) => uploaded.current.add(url)}
                  name="image"
                  label="Foto de carta"
                  hint="Es la que se ve en la lista. WebP, JPEG o PNG hasta 4 MB."
                  value={form.image_url}
                  onChange={(v) => set("image_url", v)}
                  error={errors.image_url}
                />
              </div>
            </Section>

            <Section title='3 · "Ver en tu plato" · opcional' description="Le muestra al comensal el tamaño real de la porción. Requiere el diámetro del plato.">
              <div className="sm:col-span-2">
                <AssetField
                  onUploaded={(url) => uploaded.current.add(url)}
                  name="topdown"
                  label="Foto cenital"
                  hint="Tomada desde arriba a 90° y recortada al borde del plato (ideal PNG sin fondo)."
                  optional
                  value={form.topdown_image_url}
                  onChange={(v) => set("topdown_image_url", v)}
                  error={errors.topdown_image_url}
                />
              </div>
              <Field label="Diámetro real del plato (cm)" hint="Medido de borde a borde, ej: 26" error={errors.plate_diameter_cm}>
                <input inputMode="numeric" value={form.plate_diameter_cm} onChange={(e) => set("plate_diameter_cm", e.target.value)} className={cn(inputClass, "font-mono tnum")} />
              </Field>
              <Field label="Porción / peso" hint="Ej: 350 g · Para 1 persona" error={errors.portion_label}>
                <input value={form.portion_label} maxLength={60} onChange={(e) => set("portion_label", e.target.value)} className={inputClass} />
              </Field>
              {previewDiameter && (form.topdown_image_url || form.image_url) && (
                <div className="grid gap-2 sm:col-span-2" data-testid="plate-preview">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Vista previa · proporción real</span>
                  <PlateScaleReference
                    imageUrl={form.topdown_image_url || form.image_url}
                    diameterCm={previewDiameter}
                    name={form.name || "Plato"}
                    className="w-full border border-border"
                  />
                </div>
              )}
            </Section>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border p-5">
            {confirm === "discard" ? (
              <>
                <span className="mr-auto text-sm">Hay cambios sin guardar.</span>
                <button type="button" onClick={() => setConfirm(null)} className="h-12 border border-border px-5 text-sm font-semibold">
                  Seguir editando
                </button>
                <button type="button" onClick={discard} className="h-12 bg-status-urgent px-5 text-sm font-semibold text-white">
                  Descartar cambios
                </button>
              </>
            ) : confirm === "delete" && dish ? (
              <>
                <span className="mr-auto text-sm">¿Borrar {dish.name} de la carta?</span>
                <button type="button" onClick={() => setConfirm(null)} className="h-12 border border-border px-5 text-sm font-semibold">
                  No
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (await onDelete(dish.id)) onClose();
                    else setConfirm(null);
                  }}
                  className="flex h-12 items-center gap-2 bg-status-urgent px-4 text-sm font-semibold text-white"
                >
                  <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
                  Confirmar borrado
                </button>
              </>
            ) : (
              <>
                {dish && (
                  <button
                    type="button"
                    onClick={() => setConfirm("delete")}
                    className="flex h-12 items-center gap-2 px-3 text-sm text-muted-foreground hover:text-status-urgent-ink"
                  >
                    <Trash2 aria-hidden strokeWidth={1.5} className="size-4" />
                    Borrar plato
                  </button>
                )}
                {Object.keys(errors).length > 0 && <span className="text-xs text-status-urgent-ink">Revisá los campos marcados.</span>}
                <button type="button" onClick={requestClose} className="ml-auto h-12 border border-border px-5 text-sm font-semibold">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="h-12 bg-foreground px-6 text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-50">
                  {saving ? "Guardando" : "Guardar plato"}
                </button>
              </>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-4">
        <span className="block text-sm font-semibold">{title}</span>
        {description && <span className="mt-1 block text-xs text-muted-foreground">{description}</span>}
      </legend>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
