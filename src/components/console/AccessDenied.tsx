import { signOut } from "@/app/(console)/login/actions";

export function AccessDenied({ area }: { area: string }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-status-urgent-ink">Sin permiso</p>
      <h1 className="text-3xl font-semibold tracking-tight">Tu usuario no tiene acceso {area}</h1>
      <form action={signOut}>
        <button type="submit" className="h-12 border border-border px-5 text-sm hover:border-foreground">
          Ingresar con otro usuario
        </button>
      </form>
    </main>
  );
}
