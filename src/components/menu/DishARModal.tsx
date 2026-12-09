"use client";

import { useEffect, useRef, useState } from "react";
import { Box, QrCode, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { ModelViewerElement } from "@google/model-viewer";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Dish } from "@/lib/db/menu";
import { formatCm } from "@/lib/format";

type Props = { dish: Dish | null; tableCode: string; onClose: () => void };

export function DishARModal({ dish, tableCode, onClose }: Props) {
  return (
    <Dialog open={dish !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="theme-editorial top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 bg-background p-0 text-foreground ring-0 sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100"
      >
        {/* Radix desmonta el contenido al cerrar: <model-viewer> solo existe mientras el modal está abierto. */}
        {dish?.model_glb_url && <Viewer dish={dish} glb={dish.model_glb_url} tableCode={tableCode} />}
      </DialogContent>
    </Dialog>
  );
}

type Status = "loading" | "ready" | "error";

function Viewer({ dish, glb, tableCode }: { dish: Dish; glb: string; tableCode: string }) {
  const ref = useRef<ModelViewerElement>(null);
  const [registered, setRegistered] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [progress, setProgress] = useState(0);
  const [canAR, setCanAR] = useState<boolean | null>(null);
  const [iosSrc, setIosSrc] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    let alive = true;
    import("@google/model-viewer").then(() => alive && setRegistered(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setShareUrl(`${window.location.origin}/m/${tableCode}?ar=${dish.id}`);
  }, [tableCode, dish.id]);

  // ios-src solo si hay USDZ cargado y existe de verdad; si no, model-viewer genera el USDZ desde el GLB.
  useEffect(() => {
    const usdz = dish.model_usdz_url;
    if (!usdz) return;
    const ctrl = new AbortController();
    fetch(usdz, { method: "HEAD", signal: ctrl.signal })
      .then((res) => res.ok && setIosSrc(`${usdz}#allowsContentScaling=0`))
      .catch(() => {});
    return () => ctrl.abort();
  }, [dish.model_usdz_url]);

  useEffect(() => {
    const el = ref.current;
    if (!registered || !el) return;
    const onLoad = () => {
      setStatus("ready");
      setCanAR(el.canActivateAR);
    };
    const onError = () => setStatus("error");
    const onProgress = (e: Event) => setProgress((e as CustomEvent<{ totalProgress: number }>).detail.totalProgress);
    el.addEventListener("load", onLoad);
    el.addEventListener("error", onError);
    el.addEventListener("progress", onProgress);
    return () => {
      el.removeEventListener("load", onLoad);
      el.removeEventListener("error", onError);
      el.removeEventListener("progress", onProgress);
    };
  }, [registered]);

  const dims = dish.dimensions_cm;

  return (
    <>
      <header className="flex items-start justify-between gap-4 border-b border-border px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Escala real 1:1</p>
          <DialogTitle className="mt-1 truncate font-display text-[1.75rem] leading-tight font-normal">
            {dish.name}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Vista 3D del plato. Girá el modelo con el dedo o proyectalo en tu mesa con la cámara.
          </DialogDescription>
        </div>
        <DialogClose
          aria-label="Cerrar visor"
          className="-mr-2 grid size-11 shrink-0 place-items-center active:scale-95"
        >
          <X strokeWidth={1.5} className="size-5" />
        </DialogClose>
      </header>

      <div className="relative min-h-0 flex-1 bg-[#EFEBE3]">
        {registered && (
          <model-viewer
            ref={ref}
            src={glb}
            ios-src={iosSrc ?? undefined}
            poster={dish.image_url}
            alt={`Modelo 3D de ${dish.name}`}
            ar
            ar-modes="webxr scene-viewer quick-look"
            ar-scale="fixed"
            ar-placement="floor"
            camera-controls
            touch-action="pan-y"
            shadow-intensity="0.8"
            exposure="1"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent" }}
          >
            <button
              slot="ar-button"
              type="button"
              className="absolute inset-x-5 bottom-5 flex h-12 items-center justify-center gap-2.5 bg-primary text-sm font-medium text-primary-foreground active:scale-[0.99]"
            >
              <Box aria-hidden strokeWidth={1.5} className="size-[18px]" />
              Ver en tu mesa
            </button>
            <span slot="progress-bar" />
          </model-viewer>
        )}

        {status === "loading" && (
          <div
            role="progressbar"
            aria-label="Cargando modelo 3D"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="absolute inset-x-0 top-0 h-px bg-border"
          >
            <div
              className="h-full origin-left bg-foreground transition-transform duration-150"
              style={{ transform: `scaleX(${progress})` }}
            />
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            <p className="text-sm text-muted-foreground">
              No pudimos cargar el modelo 3D. Revisá tu conexión y volvé a abrirlo.
            </p>
          </div>
        )}

        {showQr && shareUrl && (
          <div className="absolute inset-x-5 bottom-5 border border-border bg-background p-5">
            <div className="flex gap-5">
              <QRCodeSVG value={shareUrl} size={132} bgColor="#F6F4EF" fgColor="#171614" marginSize={0} />
              <div className="flex flex-col justify-between">
                <p className="text-sm leading-relaxed">
                  Escaneá con tu celular para ver <span className="font-display text-base italic">{dish.name}</span>{" "}
                  sobre la mesa, en tamaño real.
                </p>
                <button
                  type="button"
                  onClick={() => setShowQr(false)}
                  className="w-fit text-xs text-muted-foreground underline underline-offset-4"
                >
                  Ocultar código
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between gap-4 border-t border-border px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {dims ? (
          <dl className="flex gap-4 font-mono text-xs whitespace-nowrap tnum" aria-label="Medidas reales">
            <div>
              <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Ancho</dt>
              <dd>{formatCm(dims.width)} cm</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Prof.</dt>
              <dd>{formatCm(dims.depth)} cm</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Alto</dt>
              <dd>{formatCm(dims.height)} cm</dd>
            </div>
          </dl>
        ) : (
          <span />
        )}
        {canAR === false && !showQr && (
          <button
            type="button"
            onClick={() => setShowQr(true)}
            className="flex h-11 shrink-0 items-center gap-2 border border-foreground px-3.5 text-sm active:scale-[0.98]"
          >
            <QrCode aria-hidden strokeWidth={1.5} className="size-4" />
            Proyectar en tu mesa
          </button>
        )}
      </footer>
    </>
  );
}
