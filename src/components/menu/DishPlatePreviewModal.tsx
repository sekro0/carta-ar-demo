"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, Circle, KeyRound, QrCode, RotateCcw, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Dish } from "@/lib/db/menu";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTableSession } from "@/stores/table-session";
import { PlateScaleReference, REFERENCE_PLATE_CM } from "./PlateScaleReference";

type Props = {
  dish: Dish | null;
  tableCode: string;
  currency: string;
  onClose: () => void;
  onNeedPin: () => void;
};

export function DishPlatePreviewModal({ dish, ...rest }: Props) {
  return (
    <Dialog open={dish !== null} onOpenChange={(open) => !open && rest.onClose()}>
      <DialogContent
        showCloseButton={false}
        className="theme-editorial top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 bg-background p-0 text-foreground ring-0 sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100"
      >
        {/* Radix desmonta el contenido al cerrar: el cleanup de Preview apaga la cámara. */}
        {dish && <Preview key={dish.id} dish={dish} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}

type Mode = "starting" | "camera" | "reference";

function Preview({ dish, tableCode, currency, onNeedPin }: Omit<Props, "dish" | "onClose"> & { dish: Dish }) {
  const [mode, setMode] = useState<Mode>("starting");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [denied, setDenied] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const diameter = dish.plate_diameter_cm ?? REFERENCE_PLATE_CM;
  const photo = dish.topdown_image_url ?? dish.image_url;

  useEffect(() => {
    if (mode !== "starting") return;
    const coarse = window.matchMedia("(pointer: coarse)").matches && !!navigator.mediaDevices?.getUserMedia;
    setHasCamera(coarse);
    if (!coarse) {
      setMode("reference");
      return;
    }
    let alive = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((s) => {
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        setStream(s);
        setMode("camera");
      })
      .catch(() => {
        if (!alive) return;
        setDenied(true);
        setMode("reference");
      });
    return () => {
      alive = false;
    };
  }, [mode]);

  useEffect(() => {
    if (!stream) return;
    if (videoRef.current) videoRef.current.srcObject = stream;
    return () => stream.getTracks().forEach((t) => t.stop());
  }, [stream]);

  return (
    <>
      <header className="flex items-start justify-between gap-4 border-b border-border px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {mode === "reference" ? "Proporción real" : "Ver en tu plato"}
          </p>
          <DialogTitle className="mt-1 truncate font-display text-[1.75rem] leading-tight font-normal">{dish.name}</DialogTitle>
          <DialogDescription className="sr-only">
            Foto real del plato desde arriba, a su tamaño real, para compararla con tu plato o con un plato estándar.
          </DialogDescription>
        </div>
        <DialogClose aria-label="Cerrar visor" className="-mr-2 grid size-11 shrink-0 place-items-center active:scale-95">
          <X strokeWidth={1.5} className="size-5" />
        </DialogClose>
      </header>

      {mode === "starting" && (
        <div className="grid flex-1 place-items-center bg-[#171614] px-8 text-center">
          <p className="text-sm text-[#F6F4EF]/80">Abriendo la cámara</p>
        </div>
      )}

      {mode === "camera" && <CameraStage videoRef={videoRef} photo={photo} diameter={diameter} name={dish.name} />}

      {mode === "reference" && (
        <ReferenceStage
          dish={dish}
          photo={photo}
          diameter={diameter}
          tableCode={tableCode}
          denied={denied}
          hasCamera={hasCamera}
          onRetry={() => {
            setDenied(false);
            setMode("starting");
          }}
        />
      )}

      <footer className="flex items-center justify-between gap-4 border-t border-border px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0">
          <p className="font-mono text-xs tnum">{formatPrice(dish.price_cents, currency)}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground tnum" data-testid="plate-measure">
            {[`${diameter} cm`, dish.portion_label].filter(Boolean).join(" · ")}
          </p>
        </div>
        <AddToOrder dish={dish} onNeedPin={onNeedPin} />
      </footer>
    </>
  );
}

function CameraStage({
  videoRef,
  photo,
  diameter,
  name,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  photo: string;
  diameter: number;
  name: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [base, setBase] = useState(0);
  const [size, setSize] = useState(0);
  const [ring, setRing] = useState(true);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = Math.round(Math.min(el.clientWidth, el.clientHeight) * 0.72);
    setBase(fit);
    setSize(fit);
  }, []);

  return (
    <>
      <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden bg-[#171614]">
        <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 size-full object-cover" />
        {size > 0 && (
          <div
            data-testid="plate-overlay"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ width: size, height: size }}
          >
            <div className="absolute inset-0 overflow-hidden rounded-full [filter:drop-shadow(0_6px_10px_rgba(23,22,20,0.35))]">
              <Image src={photo} alt={`${name} visto desde arriba`} fill sizes="90vw" className="object-cover" />
            </div>
            {ring && (
              <>
                <div aria-hidden className="absolute -inset-px rounded-full border border-[#F6F4EF]/85" />
                <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-[#171614] px-2 py-0.5 font-mono text-[11px] text-[#F6F4EF] tnum">
                  Ø {diameter} cm
                </span>
              </>
            )}
          </div>
        )}
        {ring && (
          <p className="absolute inset-x-0 top-3 mx-auto w-fit bg-[#171614] px-3 py-1.5 text-xs text-[#F6F4EF]">
            Alineá el aro con el borde de tu plato
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border px-5 py-2">
        <label htmlFor="plate-size" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Tamaño
        </label>
        <input
          id="plate-size"
          type="range"
          min={Math.round(base * 0.35)}
          max={Math.round(base * 1.9)}
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
          aria-label="Tamaño del plato en pantalla"
          className="h-11 min-w-0 flex-1 accent-[#171614]"
        />
        <button
          type="button"
          onClick={() => setSize(base)}
          aria-label="Restablecer tamaño"
          className="grid size-11 shrink-0 place-items-center active:scale-95"
        >
          <RotateCcw strokeWidth={1.5} className="size-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => setRing((r) => !r)}
          aria-pressed={ring}
          aria-label="Aro guía"
          className={cn(
            "grid size-11 shrink-0 place-items-center border transition-colors duration-150",
            ring ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground",
          )}
        >
          <Circle strokeWidth={1.5} className="size-[18px]" />
        </button>
      </div>
    </>
  );
}

function ReferenceStage({
  dish,
  photo,
  diameter,
  tableCode,
  denied,
  hasCamera,
  onRetry,
}: {
  dish: Dish;
  photo: string;
  diameter: number;
  tableCode: string;
  denied: boolean;
  hasCamera: boolean;
  onRetry: () => void;
}) {
  const [shareUrl, setShareUrl] = useState("");
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    setShareUrl(`${window.location.origin}/m/${tableCode}?plato=${dish.id}`);
  }, [tableCode, dish.id]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#EFEBE3]">
      <div className="grid flex-1 place-items-center px-4 py-6">
        <PlateScaleReference imageUrl={photo} diameterCm={diameter} name={dish.name} className="max-h-[60dvh] w-full max-w-3xl" />
      </div>
      <div className="mx-auto w-full max-w-3xl space-y-3 px-5 pb-5">
        <p className="max-w-[52ch] text-sm leading-relaxed text-muted-foreground">
          La foto real del plato está dibujada a su tamaño, junto a un plato estándar de {REFERENCE_PLATE_CM} cm y una regla.
        </p>
        {denied && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-sm">
              Sin acceso a la cámara. Habilitala en el navegador para proyectar el plato real sobre tu mesa.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="flex h-11 items-center gap-2 border border-foreground px-3.5 text-sm active:scale-[0.98]"
            >
              <Camera aria-hidden strokeWidth={1.5} className="size-4" />
              Reintentar cámara
            </button>
          </div>
        )}
        {!hasCamera &&
          !denied &&
          shareUrl &&
          (showQr ? (
            <div className="flex gap-5 border border-border bg-background p-5">
              <QRCodeSVG value={shareUrl} size={132} bgColor="#F6F4EF" fgColor="#171614" marginSize={0} />
              <div className="flex flex-col justify-between">
                <p className="text-sm leading-relaxed">
                  Escaneá con tu celular para proyectar <span className="font-display text-base italic">{dish.name}</span> sobre
                  tu plato, en tamaño real.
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
          ) : (
            <button
              type="button"
              onClick={() => setShowQr(true)}
              className="flex h-11 items-center gap-2 border border-foreground px-3.5 text-sm active:scale-[0.98]"
            >
              <QrCode aria-hidden strokeWidth={1.5} className="size-4" />
              Probar con cámara en tu celular
            </button>
          ))}
      </div>
    </div>
  );
}

function AddToOrder({ dish, onNeedPin }: { dish: Dish; onNeedPin: () => void }) {
  const tableOpen = useTableSession((s) => s.isOpen);
  const sessionId = useTableSession((s) => s.sessionId);
  const pinRequired = useTableSession((s) => s.pinRequired);
  const add = useTableSession((s) => s.add);
  const assisted = useTableSession((s) => s.assisted);
  const [state, setState] = useState<"idle" | "busy" | "added">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!dish.is_available) return <p className="text-sm text-muted-foreground">Agotado por hoy</p>;
  if (!tableOpen) return <p className="text-right text-xs leading-snug text-muted-foreground">Mesa en solo lectura</p>;
  if (!sessionId && pinRequired)
    return (
      <button
        type="button"
        onClick={onNeedPin}
        className="flex h-12 shrink-0 items-center gap-2 border border-foreground px-4 text-sm font-medium active:scale-[0.99]"
      >
        <KeyRound aria-hidden strokeWidth={1.5} className="size-4" />
        PIN para pedir
      </button>
    );

  const submit = async () => {
    setState("busy");
    setError(null);
    const r = await add({ menuItemId: dish.id, quantity: 1 });
    setState(r.ok ? "added" : "idle");
    if (!r.ok) setError(r.error.message);
  };

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      {error && (
        <p role="alert" className="text-xs text-status-urgent">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={state === "busy" || !sessionId}
        className="h-12 bg-primary px-5 text-sm font-medium text-primary-foreground transition-[opacity,transform] duration-150 active:scale-[0.99] disabled:opacity-60"
      >
        {state === "busy" ? "Agregando" : state === "added" ? "Agregado · sumar otro" : assisted ? "Agregar a mi selección" : "Agregar al pedido"}
      </button>
    </div>
  );
}
