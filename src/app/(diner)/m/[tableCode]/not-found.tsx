export default function TableNotFound() {
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-3 px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Código no encontrado</p>
      <h1 className="font-display text-4xl leading-[1.05]">Esta mesa no existe</h1>
      <p className="max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
        Revisá el QR impreso en tu mesa o pedile ayuda al personal del salón.
      </p>
    </main>
  );
}
