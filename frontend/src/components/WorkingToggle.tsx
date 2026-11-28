import React, { useEffect } from 'react';
import { BriefcaseBusiness, Check, Loader2 } from 'lucide-react';
import { makeWorkingKey, useWorking, type WorkingEntityType } from '../stores';

interface WorkingToggleButtonProps {
  entityType: WorkingEntityType;
  entityId?: string | null;
  variant?: 'pill' | 'compact' | 'icon';
  className?: string;
  stopPropagation?: boolean;
}

export function WorkingToggle({
  entityType,
  entityId,
  variant = 'pill',
  className = '',
  stopPropagation = true,
}: WorkingToggleButtonProps) {
  const active = useWorking((s) =>
    entityId ? Boolean(s.activeKeys[makeWorkingKey(entityType, entityId)]) : false
  );
  const pending = useWorking((s) =>
    entityId ? Boolean(s.pendingKeys[makeWorkingKey(entityType, entityId)]) : false
  );
  const initialized = useWorking((s) => s.initialized);
  const fetchIds = useWorking((s) => s.fetchIds);
  const toggleWorking = useWorking((s) => s.toggleWorking);

  useEffect(() => {
    if (!initialized) {
      void fetchIds();
    }
  }, [initialized, fetchIds]);

  if (!entityId) return null;

  const handleClick = (e: React.MouseEvent) => {
    if (stopPropagation) e.stopPropagation();
    if (pending) return;
    void toggleWorking(entityType, entityId);
  };

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-pressed={active}
        aria-label={active ? 'Remove from Working' : 'Add to Working'}
        title={active ? 'In Working — Click to remove' : 'Add to Working'}
        className={`p-1.5 rounded transition-all border ${
          active
            ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/50 shadow-[0_0_10px_-3px_var(--accent)]'
            : 'bg-transparent text-[var(--text-muted)] border-transparent hover:text-[var(--accent)] hover:bg-[var(--surface-3)]'
        } ${pending ? 'opacity-60 cursor-wait' : 'cursor-pointer'} ${className}`}
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <BriefcaseBusiness size={14} />}
      </button>
    );
  }

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-pressed={active}
        title={active ? 'In Working — Click to remove' : 'Add to Working'}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-semibold border transition-all shrink-0 ${
          active
            ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/50 hover:bg-[var(--accent)]/25 shadow-[0_0_10px_-3px_var(--accent)]'
            : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--accent)]/60 hover:text-[var(--accent)]'
        } ${pending ? 'opacity-60 cursor-wait' : 'cursor-pointer'} ${className}`}
      >
        {pending ? (
          <Loader2 size={12} className="animate-spin" />
        ) : active ? (
          <Check size={12} />
        ) : (
          <BriefcaseBusiness size={12} />
        )}
        <span>{active ? 'In Working' : 'Add to Working'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-pressed={active}
      title={active ? 'In Working — Click to remove from Working' : 'Add to Working'}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-all shrink-0 ${
        active
          ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/50 hover:bg-[var(--accent)]/25 shadow-[0_0_12px_-3px_var(--accent)]'
          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--accent)]/60 hover:text-[var(--accent)]'
      } ${pending ? 'opacity-60 cursor-wait' : 'cursor-pointer'} ${className}`}
    >
      {pending ? (
        <Loader2 size={13} className="animate-spin" />
      ) : active ? (
        <Check size={13} />
      ) : (
        <BriefcaseBusiness size={13} />
      )}
      <span>{active ? 'In Working' : 'Add to Working'}</span>
    </button>
  );
}

interface WorkingFormSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function WorkingFormSwitch({ checked, onChange, disabled = false }: WorkingFormSwitchProps) {
  return (
    <div
      onClick={() => !disabled && onChange(!checked)}
      role="switch"
      aria-checked={checked}
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border transition-all select-none ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked
          ? 'bg-[var(--accent)]/10 border-[var(--accent)]/50'
          : 'bg-[var(--surface-2)] border-[var(--border)] hover:border-[var(--border-strong)]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`p-1.5 rounded-md border ${
            checked
              ? 'bg-[var(--accent)]/20 border-[var(--accent)]/40 text-[var(--accent)]'
              : 'bg-[var(--surface-3)] border-[var(--border)] text-[var(--text-muted)]'
          }`}
        >
          <BriefcaseBusiness size={15} />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[var(--text-primary)]">Add to Working</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {checked
              ? 'Enabled — this item will appear in your Working workspace.'
              : 'Track this item in your centralized Working workspace.'}
          </div>
        </div>
      </div>
      <div
        className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
          checked ? 'bg-[var(--accent)] justify-end' : 'bg-[var(--surface-3)] justify-start'
        }`}
      >
        <div
          className={`w-4 h-4 rounded-full transition-transform ${
            checked ? 'bg-black' : 'bg-[var(--text-muted)]'
          }`}
        />
      </div>
    </div>
  );
}
