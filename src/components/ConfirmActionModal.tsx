import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'lime' | 'danger';
  loading?: boolean;
  details?: string[];
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel = 'Confirmar e guardar',
  cancelLabel = 'Cancelar',
  tone = 'lime',
  loading = false,
  details,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#111215] border border-white/15 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                tone === 'danger'
                  ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                  : 'bg-[#A3E635]/15 text-[#A3E635] border border-[#A3E635]/30'
              }`}
            >
              {tone === 'danger' ? (
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <h2 id="confirm-modal-title" className="font-display text-base font-bold text-white">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Fechar confirmação"
            className="text-zinc-400 hover:text-white p-1 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">{description}</p>

        {details && details.length > 0 && (
          <ul className="space-y-1.5 bg-zinc-950 border border-white/10 rounded-xl p-3 text-xs text-zinc-300">
            {details.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#A3E635] mt-0.5">•</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-zinc-300 bg-zinc-900 border border-white/10 rounded-lg hover:text-white cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
              tone === 'danger'
                ? 'bg-red-500 text-white hover:bg-red-400'
                : 'bg-[#A3E635] text-black hover:bg-[#bef264]'
            }`}
          >
            {loading ? 'A guardar...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
