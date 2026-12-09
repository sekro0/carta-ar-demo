"use client";

import { useActionState } from "react";
import { ChefHat, ConciergeBell, ShieldCheck } from "lucide-react";
import { demoSignIn, signIn, type LoginState } from "./actions";

const initial: LoginState = { error: null };

const DEMO_ROLES = [
  { role: "waiter", label: "Salón", detail: "Mozos y barra · /staff", icon: ConciergeBell },
  { role: "kitchen", label: "Cocina", detail: "Comandas · /kds", icon: ChefHat },
  { role: "admin", label: "Administración", detail: "Acceso total · /staff /kds /admin", icon: ShieldCheck },
] as const;

export function LoginForms({ next, demo }: { next: string; demo: boolean }) {
  const [state, action, pending] = useActionState(signIn, initial);
  const [demoState, demoAction, demoPending] = useActionState(demoSignIn, initial);

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      {demo && (
        <section aria-labelledby="demo-title" className="lg:order-2">
          <h2 id="demo-title" className="font-mono text-[11px] uppercase tracking-[0.2em] text-status-warn">
            Modo demo · acceso en un clic
          </h2>
          <form action={demoAction} className="mt-4 grid gap-2">
            <input type="hidden" name="next" value={next} />
            {DEMO_ROLES.map(({ role, label, detail, icon: Icon }) => (
              <button
                key={role}
                type="submit"
                name="role"
                value={role}
                disabled={demoPending}
                className="flex min-h-16 items-center gap-4 border border-border bg-card px-5 text-left transition-[border-color,transform] duration-150 hover:border-foreground/60 active:scale-[0.99] disabled:opacity-50"
              >
                <Icon aria-hidden strokeWidth={1.5} className="size-6 shrink-0" />
                <span className="flex flex-col">
                  <span className="text-base font-medium">Entrar como {label}</span>
                  <span className="font-mono text-xs text-muted-foreground">{detail}</span>
                </span>
              </button>
            ))}
            {demoState.error && (
              <p role="alert" className="text-sm text-status-urgent-ink">
                {demoState.error}
              </p>
            )}
          </form>
        </section>
      )}

      <form action={action} className="grid max-w-md content-start gap-5">
        <input type="hidden" name="next" value={next} />
        <div className="grid gap-2">
          <label htmlFor="email" className="text-sm">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="h-12 border border-border bg-card px-3 outline-none focus:border-foreground"
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="password" className="text-sm">
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="h-12 border border-border bg-card px-3 outline-none focus:border-foreground"
          />
        </div>
        {state.error && (
          <p role="alert" className="text-sm text-status-urgent-ink">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-12 bg-primary text-sm font-medium text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? "Ingresando" : "Ingresar"}
        </button>
      </form>
    </div>
  );
}
