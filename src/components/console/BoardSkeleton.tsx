export function BoardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="flex flex-1 animate-pulse flex-col">
      <div className="h-16 border-b border-border" />
      <div className="grid flex-1 gap-4 p-5 lg:grid-cols-[380px_1fr]">
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 bg-card" />
          ))}
        </div>
        <div className="grid grid-cols-2 content-start gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-40 bg-card" />
          ))}
        </div>
      </div>
    </div>
  );
}
