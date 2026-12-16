"use client";

import { useState } from "react";
import { ChevronRight, ClipboardList, GlassWater, MessageSquare, ReceiptText, UtensilsCrossed } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { CallType } from "@/lib/validators/session";
import { cn } from "@/lib/utils";
import { useTableSession } from "@/stores/table-session";
import { CALL_LABEL, CALL_STATUS, callGroup, isActiveCall } from "./labels";

const READY_ACTION = { group: "ready_to_order", label: "Listos para pedir", icon: ClipboardList } as const;
const ACTIONS = [
  { group: "bill", label: "Pedir la cuenta", icon: ReceiptText },
  { group: "water_ice", label: "Agua o hielo", icon: GlassWater },
  { group: "cutlery", label: "Cubiertos o servilletas", icon: UtensilsCrossed },
  { group: "waiter", label: "Hablar con un mozo", icon: MessageSquare },
] as const;

const BILL_OPTIONS: { type: CallType; label: string }[] = [
  { type: "bill_cash", label: "Efectivo" },
  { type: "bill_card", label: "Tarjeta (traer posnet)" },
  { type: "bill_qr", label: "QR / Transferencia" },
];

export function CallSheet() {
  const open = useTableSession((s) => s.callOpen);
  const calls = useTableSession((s) => s.calls);
  const set = useTableSession((s) => s.set);
  const callWaiter = useTableSession((s) => s.callWaiter);
  const assisted = useTableSession((s) => s.assisted);
  const selected = useTableSession((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const [billOpen, setBillOpen] = useState(false);
  const [busy, setBusy] = useState<CallType | null>(null);
  const [notice, setNotice] = useState<{ group: string; text: string; error?: boolean } | null>(null);

  const activeFor = (group: string) => calls.find((c) => callGroup(c.call_type) === group && isActiveCall(c.status));

  const send = async (type: CallType) => {
    setBusy(type);
    const r = await callWaiter(type);
    setBusy(null);
    const group = callGroup(type);
    if (!r.ok) return setNotice({ group, text: r.error.message, error: true });
    setBillOpen(false);
    setNotice(r.data.created ? null : { group, text: "Ya le avisamos al mozo. Te mostramos el estado en vivo." });
  };

  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        set({ callOpen: o });
        if (!o) {
          setBillOpen(false);
          setNotice(null);
        }
      }}
    >
      <DrawerContent className="theme-editorial mx-auto w-full max-w-[430px] rounded-t-[6px] border-border bg-background text-foreground">
        <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerTitle className="font-display text-[2rem] leading-none font-normal">Llamar al mozo</DrawerTitle>
          <DrawerDescription className="mt-2 text-sm text-muted-foreground">
            Elegí qué necesitás para que venga con lo justo.
          </DrawerDescription>

          <ul className="mt-5 divide-y divide-border border-y border-border">
            {(assisted ? [READY_ACTION, ...ACTIONS] : ACTIONS).map(({ group, label, icon: Icon }) => {
              const active = activeFor(group);
              const isBill = group === "bill";
              const isReady = group === "ready_to_order";
              return (
                <li key={group}>
                  <button
                    type="button"
                    disabled={busy !== null}
                    aria-expanded={isBill ? billOpen : undefined}
                    onClick={() => (isBill ? setBillOpen((v) => !v) : send(group as CallType))}
                    className="flex min-h-14 w-full items-center gap-3.5 py-3 text-left transition-colors active:bg-muted/60"
                  >
                    <Icon aria-hidden strokeWidth={1.5} className={cn("size-5 shrink-0", isReady && "text-primary")} />
                    <span className="flex flex-1 flex-col">
                      <span className={cn("text-[15px]", isReady && "font-medium")}>{label}</span>
                      {isReady && selected > 0 && (
                        <span className="font-mono text-xs text-muted-foreground tnum">
                          {selected} {selected === 1 ? "ítem" : "ítems"} en tu selección
                        </span>
                      )}
                    </span>
                    {active ? (
                      <CallStatus status={active.status} detail={isBill ? CALL_LABEL[active.call_type as CallType] : undefined} />
                    ) : busy && callGroup(busy) === group ? (
                      <span className="text-xs text-muted-foreground">Enviando</span>
                    ) : isBill ? (
                      <ChevronRight
                        aria-hidden
                        strokeWidth={1.5}
                        className={cn("size-4 text-muted-foreground transition-transform", billOpen && "rotate-90")}
                      />
                    ) : null}
                  </button>
                  {isBill && billOpen && (
                    <div role="group" aria-label="Forma de pago" className="grid gap-2 pb-4 pl-[34px]">
                      <p className="text-xs text-muted-foreground">¿Cómo vas a pagar?</p>
                      {BILL_OPTIONS.map((o) => (
                        <button
                          key={o.type}
                          type="button"
                          disabled={busy !== null}
                          onClick={() => send(o.type)}
                          className="h-12 border border-border px-4 text-left text-sm transition-[border-color,transform] active:scale-[0.99] active:border-foreground disabled:opacity-50"
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {notice?.group === group && (
                    <p
                      role={notice.error ? "alert" : "status"}
                      className={cn("pb-3 pl-[34px] text-[13px]", notice.error ? "text-status-urgent" : "text-muted-foreground")}
                    >
                      {notice.text}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function CallStatus({ status, detail }: { status: string; detail?: string }) {
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em]">
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full", status === "acknowledged" ? "bg-status-ok" : "bg-status-warn")}
        />
        {CALL_STATUS[status] ?? status}
      </span>
      {detail && <span className="text-[11px] text-muted-foreground">{detail}</span>}
    </span>
  );
}
