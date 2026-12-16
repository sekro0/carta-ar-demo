"use client";

import { useId, useRef, useState } from "react";
import { ImageIcon, Upload, X } from "lucide-react";
import { uploadAsset } from "@/lib/db/admin";
import { IMAGE_HEAD_BYTES, IMAGE_RULE, checkAsset } from "@/lib/validators/admin";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { inputClass } from "./fields";

type Props = {
  /** Sufijo del data-testid. */
  name: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  /** Avisa cada archivo subido a Storage, para que el editor limpie los que no se guarden. */
  onUploaded?: (url: string) => void;
  error?: string;
  optional?: boolean;
};

export function AssetField({ name, label, hint, value, onChange, onUploaded, error, optional }: Props) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const onFile = async (file: File) => {
    setProblem(null);
    setWarning(null);
    const head = new Uint8Array(await file.slice(0, IMAGE_HEAD_BYTES).arrayBuffer());
    const check = checkAsset(file, head);
    if (!check.ok) {
      setProblem(check.error);
      return;
    }
    setBusy(true);
    try {
      const url = await uploadAsset(createClient(), file, check.contentType, check.ext);
      onUploaded?.(url);
      onChange(url);
      setWarning(check.warning);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "No se pudo subir el archivo");
    } finally {
      setBusy(false);
    }
  };

  const [over, setOver] = useState(false);

  return (
    <div className="grid content-start gap-2" data-testid={`asset-${name}`}>
      <label htmlFor={inputId} className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
        {optional && " · opcional"}
      </label>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const file = e.dataTransfer.files[0];
          if (file) void onFile(file);
        }}
        className={cn(
          "flex items-center gap-4 border border-dashed p-3 transition-colors duration-150",
          over ? "border-foreground bg-background" : "border-border",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de un asset arbitrario recién subido
          <img src={value} alt="" className="size-20 shrink-0 border border-border object-cover" />
        ) : (
          <span aria-hidden className="grid size-20 shrink-0 place-items-center border border-border text-muted-foreground">
            <ImageIcon strokeWidth={1.5} className="size-6" />
          </span>
        )}
        <div className="grid min-w-0 flex-1 gap-2">
          <p className="text-xs text-muted-foreground">{busy ? "Subiendo…" : (hint ?? "Arrastrá la imagen acá o elegila desde el equipo.")}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="flex h-11 items-center gap-2 border border-border px-4 text-sm hover:border-foreground disabled:opacity-50"
            >
              <Upload aria-hidden strokeWidth={1.5} className="size-4" />
              {busy ? "Subiendo" : value ? "Cambiar foto" : "Subir foto"}
            </button>
            {optional && value && (
              <button
                type="button"
                aria-label={`Quitar ${label}`}
                onClick={() => onChange("")}
                className="flex h-11 items-center gap-2 px-3 text-sm text-muted-foreground hover:text-foreground"
              >
                <X aria-hidden strokeWidth={1.5} className="size-4" />
                Quitar
              </button>
            )}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_RULE.accept}
          className="sr-only"
          tabIndex={-1}
          aria-label={`Archivo para ${label}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void onFile(file);
          }}
        />
      </div>
      <input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="o pegá un enlace https://…"
        className={cn(inputClass, "h-10 min-w-0 font-mono text-xs")}
      />
      {(problem ?? error) && (
        <p role="alert" className="text-xs text-status-urgent-ink">
          {problem ?? error}
        </p>
      )}
      {warning && <p className="border-l-2 border-status-warn pl-2 text-xs text-status-warn">{warning}</p>}
    </div>
  );
}
