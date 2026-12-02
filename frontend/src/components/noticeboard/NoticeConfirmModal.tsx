import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface NoticeConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function NoticeConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}: NoticeConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-[var(--surface)] border border-[var(--border-strong)] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] bg-[var(--surface-2)]">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-lg border ${
                danger
                  ? 'bg-[var(--danger)]/15 border-[var(--danger)]/35 text-[var(--danger)]'
                  : 'bg-[var(--warning)]/15 border-[var(--warning)]/35 text-[var(--warning)]'
              }`}
            >
              <AlertTriangle size={18} />
            </div>
            <h3 className="font-bold text-base text-[var(--text-primary)]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5">
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">{message}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[var(--border)] bg-[var(--surface-2)]/60">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--surface-3)] text-[var(--text-primary)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              danger
                ? 'bg-[var(--danger)] text-white hover:brightness-110'
                : 'bg-[var(--accent)] text-black hover:brightness-110'
            } disabled:opacity-50`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
