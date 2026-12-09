"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelViewerElement } from "@google/model-viewer";

/** Vista previa del editor: se monta solo a pedido y es el único <model-viewer> de /admin. */
export function ModelPreview({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<ModelViewerElement>(null);
  const [registered, setRegistered] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let alive = true;
    import("@google/model-viewer").then(() => alive && setRegistered(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!registered || !el) return;
    setStatus("loading");
    const onLoad = () => setStatus("ready");
    const onError = () => setStatus("error");
    el.addEventListener("load", onLoad);
    el.addEventListener("error", onError);
    return () => {
      el.removeEventListener("load", onLoad);
      el.removeEventListener("error", onError);
    };
  }, [registered, src]);

  return (
    <div data-testid="model-preview" data-status={status} className="relative h-72 border border-border bg-[#EFEBE3]">
      {registered && (
        <model-viewer
          ref={ref}
          src={src}
          alt={alt}
          camera-controls
          shadow-intensity="0.8"
          exposure="1"
          style={{ width: "100%", height: "100%", backgroundColor: "transparent" }}
        />
      )}
      {status !== "ready" && (
        <p className="absolute inset-0 grid place-items-center font-mono text-xs uppercase tracking-[0.16em] text-[#645E56]">
          {status === "error" ? "No se pudo cargar el modelo" : "Cargando modelo"}
        </p>
      )}
    </div>
  );
}
