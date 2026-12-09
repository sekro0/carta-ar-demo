"use client";

import { useId, useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { uploadAsset } from "@/lib/db/admin";
import { ASSET_RULES, checkAsset, type AssetKind } from "@/lib/validators/admin";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { inputClass } from "./fields";

type Props = {
  kind: AssetKind;
  label: string;
  value: string;
  onChange: (url: string) => void;
  /** Avisa cada archivo subido a Storage, para que el editor limpie los que no se guarden. */
  onUploaded?: (url: string) => void;
  error?: string;
  optional?: boolean;
};

export function AssetField({ kind, label, value, onChange, onUploaded, error, optional }: Props) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const onFile = async (file: File) => {
    setProblem(null);
    setWarning(null);
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const check = checkAsset(kind, file, head);
    if (!check.ok) {
      setProblem(check.error);
      return;
    }
    setBusy(true);
    try {
      const url = await uploadAsset(createClient(), kind, file, check.contentType);
      onUploaded?.(url);
      onChange(url);
      setWarning(check.warning);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "No se pudo subir el archivo");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid content-start gap-2" data-testid={`asset-${kind}`}>
      <label htmlFor={inputId} className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
        {optional && " · opcional"}
      </label>
      <div className="flex gap-2">
        {kind === "image" && value && (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura de un asset arbitrario recién subido
          <img src={value} alt="" className="size-12 shrink-0 border border-border object-cover" />
        )}
        <input
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={kind === "image" ? "https://…" : `/models/plato.${kind}`}
          className={cn(inputClass, "min-w-0 font-mono text-xs")}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="flex h-12 shrink-0 items-center gap-2 border border-border px-4 text-sm hover:border-foreground disabled:opacity-50"
        >
          <Upload aria-hidden strokeWidth={1.5} className="size-4" />
          {busy ? "Subiendo" : "Subir"}
        </button>
        {optional && value && (
          <button
            type="button"
            aria-label={`Quitar ${label}`}
            onClick={() => onChange("")}
            className="grid h-12 w-12 shrink-0 place-items-center border border-border hover:border-foreground"
          >
            <X aria-hidden strokeWidth={1.5} className="size-4" />
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept={ASSET_RULES[kind].accept}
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
      {(problem ?? error) && (
        <p role="alert" className="text-xs text-status-urgent-ink">
          {problem ?? error}
        </p>
      )}
      {warning && <p className="border-l-2 border-status-warn pl-2 text-xs text-status-warn">{warning}</p>}
    </div>
  );
}
