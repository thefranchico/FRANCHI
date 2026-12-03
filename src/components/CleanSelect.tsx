import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface CleanSelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CleanSelectProps {
  label?: string;
  value: string;
  options: CleanSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  align?: 'left' | 'right';
}

export function CleanSelect({
  label,
  value,
  options,
  onChange,
  className = '',
  align = 'left',
}: CleanSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm bg-white border rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
          open
            ? 'border-neutral-900 ring-1 ring-neutral-900'
            : 'border-neutral-200 hover:border-neutral-400'
        }`}
      >
        <span className="truncate text-left">
          {label && <span className="text-neutral-400 mr-1.5">{label}:</span>}
          <span className="font-medium text-neutral-900">{selected?.label || 'Selecionar'}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-neutral-500 shrink-0 transition-transform ${
            open ? 'rotate-180 text-neutral-900' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute top-full mt-1.5 min-w-full w-max max-w-xs bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 z-40 max-h-64 overflow-y-auto ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-neutral-100 text-neutral-950 font-medium'
                    : 'text-neutral-700 hover:bg-neutral-50 hover:text-neutral-950'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate">{opt.label}</div>
                  {opt.hint && <div className="text-xs text-neutral-400 truncate">{opt.hint}</div>}
                </div>
                {isSelected && <Check className="w-4 h-4 text-neutral-950 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
