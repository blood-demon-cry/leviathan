'use client';

import { useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';

interface ShareDrawerProps {
  open: boolean;
  title: string;
  subtitle: string;
  onClose: () => void;
}

export function ShareDrawer({ open, title, subtitle, onClose }: ShareDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          url: window.location.href,
        });
      } catch {
        // user cancelled
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl border-t border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-text">Bagikan</h2>
              <p className="text-xs text-muted">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup bagikan"
              className="rounded-lg p-1 text-muted hover:bg-bg hover:text-text"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="flex w-full items-center gap-3 rounded-xl border border-border bg-bg px-4 py-3 text-sm font-medium text-text hover:border-primary/40"
          >
            {copied ? (
              <Check className="h-4 w-4 text-primary-light" />
            ) : (
              <Copy className="h-4 w-4 text-primary-light" />
            )}
            {copied ? 'Tautan disalin!' : 'Salin tautan chapter'}
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="flex w-full items-center gap-3 rounded-xl border border-border bg-bg px-4 py-3 text-sm font-medium text-text hover:border-primary/40"
          >
            <Share2 className="h-4 w-4 text-primary-light" />
            Bagikan lewat aplikasi lain
          </button>
        </div>
      </div>
    </div>
  );
}