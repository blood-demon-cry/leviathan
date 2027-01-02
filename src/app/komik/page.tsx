import { Suspense } from 'react';
import { KomikBrowser } from '@/components/komik/KomikBrowser';

export default function KomikPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-3 py-4">
          <div className="h-7 w-40 animate-pulse rounded bg-surface-elevated" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-surface-elevated" />
        </div>
      }
    >
      <KomikBrowser />
    </Suspense>
  );
}