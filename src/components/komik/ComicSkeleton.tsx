export function ComicGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-2xl border border-border bg-surface"
        >
          <div className="aspect-[3/4] w-full animate-pulse bg-surface-elevated" />
          <div className="space-y-2 p-2.5">
            <div className="h-4 w-4/5 animate-pulse rounded bg-surface-elevated" />
            <div className="h-6 w-full animate-pulse rounded bg-surface-elevated" />
          </div>
        </div>
      ))}
    </div>
  );
}