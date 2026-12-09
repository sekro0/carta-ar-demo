export function MenuSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando carta" className="animate-pulse px-5 pt-10">
      <div className="h-3 w-28 bg-muted" />
      <div className="mt-4 h-10 w-56 bg-muted" />
      <div className="mt-3 h-4 w-36 bg-muted" />
      <div className="mt-8 flex gap-5 border-y border-border py-4">
        {[64, 80, 56, 60].map((w) => (
          <div key={w} className="h-3 bg-muted" style={{ width: w }} />
        ))}
      </div>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="grid grid-cols-[1fr_96px] gap-4 border-b border-border py-5">
          <div className="space-y-2.5">
            <div className="h-5 w-40 bg-muted" />
            <div className="h-3 w-full bg-muted" />
            <div className="h-3 w-3/4 bg-muted" />
            <div className="h-3 w-16 bg-muted" />
          </div>
          <div className="size-24 bg-muted" />
        </div>
      ))}
    </div>
  );
}
