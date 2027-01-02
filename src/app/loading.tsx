export default function Loading() {
  return (
    <div className="space-y-5 py-2">
      <div className="h-7 w-40 animate-pulse rounded-lg bg-surface-elevated" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <div className="aspect-[3/4] w-full animate-pulse bg-surface-elevated" />
            <div className="space-y-2 p-3">
              <div className="h-3.5 w-4/5 animate-pulse rounded bg-surface-elevated" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-surface-elevated" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}