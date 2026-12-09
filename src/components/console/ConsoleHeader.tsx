"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Volume2, VolumeX } from "lucide-react";
import { signOut } from "@/app/(console)/login/actions";
import type { StaffRole } from "@/lib/db/staff";
import { cn } from "@/lib/utils";
import { useNow } from "./hooks";

const NAV: { href: string; label: string; roles: StaffRole[] }[] = [
  { href: "/staff", label: "Salón", roles: ["admin", "waiter"] },
  { href: "/kds", label: "Cocina", roles: ["admin", "kitchen"] },
  { href: "/admin", label: "Admin", roles: ["admin"] },
];

const clock = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

type Props = {
  staff: { display_name: string; role: StaffRole };
  sound?: { enabled: boolean; toggle: () => void };
  connected: boolean;
};

export function ConsoleHeader({ staff, sound, connected }: Props) {
  const pathname = usePathname();
  const now = useNow(15_000);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-stretch border-b border-border bg-background">
      <nav aria-label="Pantallas" className="flex items-stretch">
        {NAV.filter((n) => n.roles.includes(staff.role)).map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={pathname === n.href ? "page" : undefined}
            className={cn(
              "flex items-center border-r border-border px-3 text-sm font-semibold uppercase tracking-[0.08em] sm:px-5 sm:tracking-[0.14em]",
              pathname === n.href ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {n.label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-stretch">
        <span
          className="hidden items-center gap-2 border-l border-border px-4 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground sm:flex"
          aria-live="polite"
        >
          <span aria-hidden className={cn("size-2 rounded-full", connected ? "bg-status-ok" : "bg-status-urgent")} />
          {connected ? "En vivo" : "Reconectando"}
        </span>
        <span className="hidden items-center border-l border-border px-4 font-mono text-lg tnum md:flex">
          {now ? clock.format(now) : "--:--"}
        </span>
        {sound && (
          <button
            type="button"
            onClick={sound.toggle}
            aria-pressed={sound.enabled}
            className={cn(
              "flex min-w-12 items-center justify-center gap-2 border-l border-border px-3 text-sm sm:px-4",
              sound.enabled ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {sound.enabled ? (
              <Volume2 aria-hidden strokeWidth={1.5} className="size-5" />
            ) : (
              <VolumeX aria-hidden strokeWidth={1.5} className="size-5" />
            )}
            <span className="sr-only sm:not-sr-only">Sonido: {sound.enabled ? "Activado" : "Silenciado"}</span>
          </button>
        )}
        <form action={signOut} className="flex border-l border-border">
          <button type="submit" className="flex min-w-12 items-center justify-center gap-2 px-3 text-sm text-muted-foreground hover:text-foreground sm:px-4">
            <LogOut aria-hidden strokeWidth={1.5} className="size-5" />
            <span className="hidden lg:inline">{staff.display_name}</span>
            <span className="sr-only lg:hidden">Cerrar sesión de {staff.display_name}</span>
          </button>
        </form>
      </div>
    </header>
  );
}
