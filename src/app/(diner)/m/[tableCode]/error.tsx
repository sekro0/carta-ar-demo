"use client";

export default function TableError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-4 px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Sin conexión con la carta</p>
      <h1 className="font-display text-4xl leading-[1.05]">No pudimos cargar el menú</h1>
      <button
        type="button"
        onClick={reset}
        className="h-12 w-fit border border-foreground px-5 text-sm font-medium transition-transform active:scale-[0.98]"
      >
        Reintentar
      </button>
    </main>
  );
}
