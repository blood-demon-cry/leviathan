'use client';

import { X } from 'lucide-react';

/** Panel yang muncul dari bawah layar. */
export function Lembar({ judul, onTutup, children }: { judul: string; onTutup: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onTutup}>
      <div role="dialog" aria-modal="true" aria-label={judul} onClick={(e) => e.stopPropagation()} className="mx-auto max-h-[75vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl border border-border bg-surface p-4 pb-6">
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 truncate font-bold text-text">{judul}</p>
          <button type="button" onClick={onTutup} aria-label="Tutup" className="rounded-full bg-surface-elevated p-2 text-muted"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
