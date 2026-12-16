"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { resetDemo, saveVenue, type AdminData } from "@/lib/db/admin";
import { serviceModeOf, venueSchema, type ServiceMode, type VenueInput } from "@/lib/validators/admin";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { onAccent } from "@/lib/color";
import { Field, PanelTitle, fieldErrors, inputClass } from "./fields";
import type { Run } from "./AdminBoard";

const HEX = /^#[0-9A-Fa-f]{6}$/;
const MODES: { value: ServiceMode; label: string; hint: string }[] = [
  {
    value: "assisted",
    label: "Salón asistido (Recomendado)",
    hint: "Los comensales arman su selección y llaman al mozo para pedir. Sin envío directo a cocina.",
  },
  {
    value: "direct",
    label: "Pedido directo",
    hint: "Los comensales envían comandas directo a cocina (/kds) desde la mesa.",
  },
];
const SWATCHES = ["#8C2F1B", "#B5562B", "#2F5D3A", "#1F6F8B", "#3B3A6B", "#171614"];

export function IdentityTab({ data, run }: { data: AdminData; run: Run }) {
  const { venue } = data;
  const [form, setForm] = useState<VenueInput>({
    venue_name: venue.venue_name,
    venue_subtitle: venue.venue_subtitle,
    accent_color: venue.accent_color,
    currency_symbol: venue.currency_symbol,
    require_table_pin: venue.require_table_pin,
    service_mode: serviceModeOf(venue.service_mode),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof VenueInput>(k: K, v: VenueInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const accent = HEX.test(form.accent_color) ? form.accent_color : venue.accent_color;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = venueSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
    setErrors({});
    setSaving(true);
    await run((db) => saveVenue(db, venue.id, parsed.data), "Identidad publicada en la carta");
    setSaving(false);
  };

  return (
    <div className="grid gap-8 p-5 xl:grid-cols-[1fr_380px]">
      <form onSubmit={submit} noValidate className="grid content-start gap-5">
        <PanelTitle>Identidad del local</PanelTitle>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nombre del local" error={errors.venue_name}>
            <input value={form.venue_name} onChange={(e) => set("venue_name", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Subtítulo" error={errors.venue_subtitle}>
            <input value={form.venue_subtitle} onChange={(e) => set("venue_subtitle", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Color de acento" error={errors.accent_color}>
            <div className="flex gap-2">
              <input
                type="color"
                aria-label="Selector de color de acento"
                value={accent}
                onChange={(e) => set("accent_color", e.target.value.toUpperCase())}
                className="h-12 w-14 shrink-0 cursor-pointer border border-border bg-background p-1"
              />
              <input
                aria-label="Color de acento en hex"
                value={form.accent_color}
                onChange={(e) => set("accent_color", e.target.value.trim())}
                className={cn(inputClass, "font-mono uppercase")}
              />
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Colores sugeridos">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Usar ${c}`}
                  aria-pressed={form.accent_color.toUpperCase() === c}
                  onClick={() => set("accent_color", c)}
                  className={cn("size-9 border-2", form.accent_color.toUpperCase() === c ? "border-foreground" : "border-transparent")}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </Field>
          <Field label="Moneda" hint="Símbolo antes del precio: $, US$, €" error={errors.currency_symbol}>
            <input value={form.currency_symbol} onChange={(e) => set("currency_symbol", e.target.value)} className={cn(inputClass, "font-mono")} />
          </Field>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Modo de operación</legend>
          {MODES.map((m) => (
            <label
              key={m.value}
              className={cn(
                "flex min-h-12 cursor-pointer items-start gap-3 border bg-card px-4 py-3 transition-colors",
                form.service_mode === m.value ? "border-foreground" : "border-border",
              )}
            >
              <input
                type="radio"
                name="service_mode"
                value={m.value}
                checked={form.service_mode === m.value}
                onChange={() => set("service_mode", m.value)}
                className="mt-0.5 size-5 shrink-0 accent-[#2E8B57]"
              />
              <span>
                <span className="block font-medium">{m.label}</span>
                <span className="block text-xs text-muted-foreground">{m.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="flex min-h-12 items-center gap-3 border border-border bg-card px-4 py-3">
          <input
            type="checkbox"
            checked={form.require_table_pin}
            onChange={(e) => set("require_table_pin", e.target.checked)}
            className="size-5 accent-[#2E8B57]"
          />
          <span>
            <span className="block font-medium">PIN obligatorio para pedir</span>
            <span className="block text-xs text-muted-foreground">
              El mozo comparte el PIN de 4 dígitos al abrir la mesa; sin PIN la carta queda en solo lectura.
            </span>
          </span>
        </label>
        <button
          type="submit"
          disabled={saving}
          className="h-12 w-fit bg-foreground px-6 text-sm font-semibold text-background active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? "Publicando" : "Publicar en la carta"}
        </button>
      </form>

      <div className="grid content-start gap-8">
        <section aria-label="Vista previa de la carta" className="grid gap-3">
          <PanelTitle>Vista previa</PanelTitle>
          {/* Muestra de la cabecera editorial del comensal con los valores en edición */}
          <div className="border border-border bg-[#F6F4EF] p-6 text-[#171614]">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#645E56]">Mesa 01 · Salón</p>
            <p className="mt-4 font-display text-4xl leading-none">{form.venue_name || "Nombre del local"}</p>
            <p className="mt-2 font-display text-lg italic text-[#645E56]">{form.venue_subtitle}</p>
            <div className="mt-6 flex items-center justify-between border-t border-[#E2DDD4] pt-4">
              <span className="font-mono text-sm tnum">{formatPrice(1250000, form.currency_symbol || "$")}</span>
              <span className="px-4 py-2.5 text-sm font-medium" style={{ backgroundColor: accent, color: onAccent(accent) }}>
                {form.service_mode === "assisted" ? "Agregar a mi selección" : "Agregar al pedido"}
              </span>
            </div>
          </div>
        </section>
        <ResetDemo run={run} />
      </div>
    </div>
  );
}

function ResetDemo({ run }: { run: Run }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <section aria-labelledby="reset-title" className="grid gap-3 border border-border bg-card p-5">
      <h2 id="reset-title" className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Escenario de demo
      </h2>
      <p className="text-sm text-muted-foreground">
        Cierra todas las mesas, borra carritos, comandas y llamados, deja la Mesa 01 abierta y vacía y vuelve al modo Salón asistido
        para la próxima reunión. La carta y la identidad no se tocan.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-12 w-fit items-center gap-2 border border-status-urgent px-5 text-sm font-semibold text-status-urgent-ink hover:bg-status-urgent/10"
      >
        <RotateCcw aria-hidden strokeWidth={1.5} className="size-4" />
        Reiniciar escenario de demo
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="theme-console max-w-md gap-0 border border-border bg-card p-0 text-foreground sm:max-w-md">
          <div className="border-b border-border p-5">
            <DialogTitle className="font-sans text-xl font-semibold">Reiniciar escenario de demo</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              Se borran todas las sesiones de mesa con sus pedidos y llamados. No se puede deshacer.
            </DialogDescription>
          </div>
          <div className="grid grid-cols-2 gap-2 p-5">
            <button type="button" onClick={() => setOpen(false)} className="h-12 border border-border text-sm font-semibold">
              Volver
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await run((db) => resetDemo(db), "Demo reiniciada: Mesa 01 abierta y vacía");
                setBusy(false);
                if (ok) setOpen(false);
              }}
              className="h-12 bg-status-urgent text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? "Reiniciando" : "Reiniciar ahora"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
