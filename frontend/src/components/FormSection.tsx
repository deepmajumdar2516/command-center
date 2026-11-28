import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function CollapsibleSection({ title, subtitle, defaultOpen = false, children }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-[var(--border)] rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown size={16} className="text-[var(--accent)] shrink-0" />
          ) : (
            <ChevronRight size={16} className="text-[var(--text-muted)] shrink-0" />
          )}
          <span className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">{title}</span>
        </div>
        {subtitle && <span className="text-[11px] text-[var(--text-dim)]">{subtitle}</span>}
      </button>
      {open && <div className="p-4 space-y-4 bg-[var(--surface)]">{children}</div>}
    </div>
  );
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export function FormField({ label, required, optional, error, hint, children }: FormFieldProps) {
  return (
    <div>
      <label className="block text-sm text-[var(--text-muted)] mb-1">
        {label}
        {required && <span className="text-[var(--danger)] ml-1">*</span>}
        {!required && optional && <span className="text-[11px] text-[var(--text-dim)] ml-1.5">(Optional)</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-[var(--text-dim)] mt-1">{hint}</p>}
      {error && <p className="text-xs text-[var(--danger)] mt-1">{error}</p>}
    </div>
  );
}
