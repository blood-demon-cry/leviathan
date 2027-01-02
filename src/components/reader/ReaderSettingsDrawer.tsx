'use client';

import { X } from 'lucide-react';
import type { ReaderSettings } from '@/lib/storage';
import { ReaderOptions } from '@/components/settings/ReaderOptions';

interface ReaderSettingsDrawerProps {
  open: boolean;
  settings: ReaderSettings;
  onClose: () => void;
  onUpdate: (patch: Partial<ReaderSettings>) => void;
  onModeChange: (mode: 'gulir' | 'halaman') => void;
  modeLocked: boolean;
  onOpenGuide: () => void;
}

export function ReaderSettingsDrawer({
  open,
  settings,
  onClose,
  onUpdate,
  onModeChange,
  modeLocked,
  onOpenGuide,
}: ReaderSettingsDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/10"
      onClick={onClose}
    >
      <div
        className="max-h-[62vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-text">Pengaturan Baca</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengaturan"
              className="rounded-lg p-1 text-muted hover:bg-bg hover:text-text"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <ReaderOptions s={settings} onUpdate={onUpdate} onModeChange={onModeChange} modeLocked={modeLocked} />

          <button type="button" onClick={onOpenGuide}
            className="w-full border-t border-border pt-4 text-left text-sm font-semibold text-text">
            Lihat panduan lagi
          </button>
        </div>
      </div>
    </div>
  );
}