import { useEffect, useRef, useState } from 'react';
import { Calendar, X } from 'lucide-react';
import { formatDateDDMMYYYY, parseDDMMYYYYToIso } from '../utils/dateFormat';

interface DateInputProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  onValidityChange?: (isValid: boolean) => void;
  placeholder?: string;
  required?: boolean;
  min?: string;
  max?: string;
  hasError?: boolean;
  id?: string;
  name?: string;
}

/**
 * Date picker input displaying DD-MM-YYYY while syncing with a native calendar picker.
 */
export function DateInput({
  value,
  onChange,
  onValidityChange,
  placeholder = 'DD-MM-YYYY',
  required = false,
  min,
  max,
  hasError = false,
  id,
  name,
}: DateInputProps) {
  const [text, setText] = useState(() => (value ? formatDateDDMMYYYY(value) : ''));
  const nativePickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(value ? formatDateDDMMYYYY(value) : '');
    onValidityChange?.(true);
  }, [value]);

  const handleTextChange = (raw: string) => {
    setText(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      onChange('');
      onValidityChange?.(true);
      return;
    }
    const parsed = parseDDMMYYYYToIso(trimmed);
    if (parsed !== null) {
      onChange(parsed);
      onValidityChange?.(true);
    } else {
      onValidityChange?.(false);
    }
  };

  const handleNativeChange = (iso: string) => {
    onChange(iso);
    setText(iso ? formatDateDDMMYYYY(iso) : '');
    onValidityChange?.(true);
  };

  const openNativePicker = () => {
    const el = nativePickerRef.current;
    if (!el) return;
    if (typeof (el as any).showPicker === 'function') {
      try {
        (el as any).showPicker();
      } catch {
        el.focus();
      }
    } else {
      el.focus();
    }
  };

  const borderClass = hasError
    ? 'border-[var(--danger)] focus-within:border-[var(--danger)]'
    : 'border-[var(--border)] focus-within:border-[var(--accent)]';

  return (
    <div className={`relative flex items-center bg-[var(--surface-2)] border rounded transition-colors ${borderClass}`}>
      <input
        id={id}
        name={name}
        type="text"
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        placeholder={placeholder}
        inputMode="numeric"
        className="w-full bg-transparent px-3 py-2 pr-14 text-[var(--text-primary)] outline-none placeholder:text-[var(--text-dim)]"
      />
      <div className="absolute right-2 flex items-center gap-1">
        {!required && text && (
          <button
            type="button"
            onClick={() => handleNativeChange('')}
            className="p-1 text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
            title="Clear date"
          >
            <X size={13} />
          </button>
        )}
        <div className="relative flex items-center justify-center w-7 h-7 rounded hover:bg-[var(--surface-3)] transition-colors">
          <Calendar size={15} className="text-[var(--text-muted)] pointer-events-none" />
          <input
            ref={nativePickerRef}
            type="date"
            value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''}
            min={min}
            max={max}
            onChange={(e) => handleNativeChange(e.target.value)}
            onClick={openNativePicker}
            aria-label="Pick date from calendar"
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </div>
      </div>
    </div>
  );
}
