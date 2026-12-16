"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { ArrowUpRight } from "lucide-react";
import { useLiveData } from "@/components/console/hooks";
import { loadHub, type HubStatus } from "@/lib/db/hub";
import { cn } from "@/lib/utils";

const VIEWS = [
  { href: "/m/M01", label: "Vista comensal", detail: "Carta, Ver en tu plato, carrito y llamado · Mesa 01" },
  { href: "/staff", label: "Panel de salón", detail: "Mesas, llamados con SLA y retiros" },
  { href: "/kds", label: "Pantalla de cocina", detail: "Comandas en vivo por antigüedad" },
  { href: "/admin", label: "Panel admin", detail: "Carta, fotos cenitales, QRs e identidad" },
];

export function HubLive({ initial }: { initial: HubStatus }) {
  const { data, connected } = useLiveData("hub", ["tables", "orders", "service_calls", "venue_settings"], loadHub);
  const status = data ?? initial;
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/m/M01`), []);

  const stats = [
    { label: "Mesas abiertas", value: `${status.openTables}/${status.tables}`, testid: "hub-open-tables" },
    { label: "Llamados activos", value: String(status.activeCalls), testid: "hub-calls", warn: status.activeCalls > 0 },
    { label: "Comandas en curso", value: String(status.ordersInProgress), testid: "hub-orders" },
  ];

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-center gap-12 px-6 py-12 lg:grid-cols-[1fr_420px] lg:gap-16">
      <div className="flex flex-col justify-between gap-10">
        <header>
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            <span aria-hidden className={cn("size-2 rounded-full", connected ? "bg-status-ok" : "bg-muted-foreground")} />
            Demo presencial {connected ? "· en vivo" : ""}
          </p>
          <h1 data-testid="hub-venue" className="mt-5 text-5xl font-semibold leading-[0.95] tracking-tight md:text-6xl">
            {status.venueName}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">{status.venueSubtitle}</p>
          <p
            data-testid="hub-mode"
            className="mt-5 inline-flex border border-border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.16em]"
          >
            {status.assisted ? "Salón asistido" : "Pedido directo"}
          </p>
        </header>

        <dl className="grid grid-cols-3 border-y border-border">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("py-5", i > 0 && "border-l border-border pl-5")}>
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd data-testid={s.testid} className={cn("mt-1 font-mono text-4xl font-semibold tnum", s.warn && "text-status-warn")}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>

        <nav aria-label="Vistas del sistema">
          <ul className="divide-y divide-border border-y border-border">
            {VIEWS.map((v) => (
              <li key={v.href}>
                <Link
                  href={v.href}
                  className="group flex min-h-16 items-center gap-4 py-3 transition-colors duration-150 hover:bg-card"
                >
                  <span className="w-24 shrink-0 font-mono text-xs text-muted-foreground">{v.href}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{v.label}</span>
                    <span className="block text-sm text-muted-foreground">{v.detail}</span>
                    {v.href === "/kds" && status.assisted && (
                      <span className="block text-xs text-muted-foreground/80">Disponible en modo Pedido directo</span>
                    )}
                  </span>
                  <ArrowUpRight
                    aria-hidden
                    strokeWidth={1.5}
                    className="mr-2 size-5 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <section aria-labelledby="qr-heading" className="flex flex-col border border-border bg-card">
        <div className="border-b border-border p-5">
          <h2 id="qr-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Escaneá con la cámara
          </h2>
          <p className="mt-1 text-sm">Entrás a la Mesa 01 como comensal, sin pasos intermedios.</p>
        </div>
        <div className="grid flex-1 place-items-center p-5 sm:p-8">
          <div className="w-full max-w-[340px] bg-white p-5">
            {url ? (
              <QRCodeSVG data-testid="hub-qr" data-url={url} value={url} size={300} level="M" marginSize={0} fgColor="#111214" bgColor="#FFFFFF" title="QR de la Mesa 01" className="block h-auto w-full" />
            ) : (
              <div className="aspect-square w-full" />
            )}
          </div>
        </div>
        <p className="border-t border-border px-5 py-4 text-center font-mono text-xs text-muted-foreground break-all">{url || " "}</p>
      </section>
    </main>
  );
}
