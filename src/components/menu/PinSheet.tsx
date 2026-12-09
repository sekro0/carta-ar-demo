"use client";

import { useState } from "react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { useTableSession } from "@/stores/table-session";

export function PinSheet() {
  const open = useTableSession((s) => s.pinOpen);
  const set = useTableSession((s) => s.set);
  const join = useTableSession((s) => s.join);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) return setError("El PIN tiene 4 dígitos.");
    setBusy(true);
    const r = await join(pin);
    setBusy(false);
    if (r.ok) {
      setPin("");
      setError(null);
    } else {
      setError(r.error.message);
      setPin("");
    }
  };

  return (
    <Drawer open={open} onOpenChange={(o) => set({ pinOpen: o })}>
      <DrawerContent className="theme-editorial mx-auto w-full max-w-[430px] rounded-t-[6px] border-border bg-background text-foreground">
        <form onSubmit={submit} className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerTitle className="font-display text-[2rem] leading-none font-normal">PIN de la mesa</DrawerTitle>
          <DrawerDescription className="mt-2 max-w-[34ch] text-sm leading-relaxed text-muted-foreground">
            Pedile al mozo los 4 dígitos de tu mesa para pedir y llamar desde el celular.
          </DrawerDescription>
          <label htmlFor="table-pin" className="sr-only">
            PIN de 4 dígitos
          </label>
          <input
            id="table-pin"
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{4}"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "pin-error" : undefined}
            className="mt-6 h-16 w-full border border-border bg-card text-center font-mono text-3xl tracking-[0.6em] tnum outline-none focus:border-foreground aria-invalid:border-status-urgent"
          />
          {error && (
            <p id="pin-error" role="alert" className="mt-2 text-sm text-status-urgent">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || pin.length !== 4}
            className="mt-5 h-12 w-full bg-primary text-sm font-medium text-primary-foreground transition-opacity disabled:opacity-50"
          >
            {busy ? "Verificando" : "Confirmar"}
          </button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
