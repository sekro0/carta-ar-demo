// Hub provisorio: el Launchpad real se construye en la Fase 5.
export default function HubPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-3 px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
        Demo presencial
      </p>
      <h1 className="font-display text-5xl leading-none">Carta Digital</h1>
      <p className="max-w-md text-muted-foreground">
        Carta 3D con AR a escala real, pedidos desde la mesa y gestión de salón y cocina.
      </p>
    </main>
  );
}
