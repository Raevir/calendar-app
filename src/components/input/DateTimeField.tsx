import { useRef } from "react";
import { FaCalendarDays } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { formatLocalDateTime, parseLocalDateTime } from "../../lib/time";

interface DateTimeFieldProps {
  /** Local date and time as "YYYY-MM-DD HH:mm" (24-hour), or '' when empty. */
  value: string;
  onChange: (value: string) => void;
  className?: string;
  'aria-label'?: string;
}

/**
 * A date-time field that always shows and accepts "YYYY-MM-DD HH:mm" in 24-hour time,
 * whatever the system locale. The calendar button opens the system picker as a helper.
 */
export function DateTimeField({ value, onChange, className = '', ...rest }: DateTimeFieldProps) {
  const pickerRef = useRef<HTMLInputElement>(null);
  const invalid = value.trim() !== '' && !parseLocalDateTime(value);

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    const current = parseLocalDateTime(value);
    picker.value = current ? formatLocalDateTime(current).replace(' ', 'T') : '';
    try {
      picker.showPicker();
    } catch {
      picker.focus();
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          spellCheck={false}
          placeholder="YYYY-MM-DD HH:mm"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => {
            // Normalise e.g. "2026-12-3 9:05" style input that still parsed
            const parsed = parseLocalDateTime(value);
            if (parsed) onChange(formatLocalDateTime(parsed));
          }}
          aria-invalid={invalid}
          aria-label={rest['aria-label']}
          className={twMerge(className, 'pr-9 font-mono tabular-nums', invalid && 'border-red-400 focus:border-red-400 focus:ring-red-400')}
        />
        <button
          type="button"
          onClick={openPicker}
          title="Pick from calendar"
          aria-label="Pick from calendar"
          className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <FaCalendarDays className="w-3.5 h-3.5" />
        </button>
        {/* Hidden native picker; its value is converted back to the 24-hour text format */}
        <input
          ref={pickerRef}
          type="datetime-local"
          tabIndex={-1}
          aria-hidden
          className="absolute right-0 bottom-0 w-0 h-0 opacity-0 pointer-events-none"
          onChange={(e) => {
            const picked = parseLocalDateTime(e.target.value);
            if (picked) onChange(formatLocalDateTime(picked));
          }}
        />
      </div>
      {invalid && <span className="text-xs text-red-300">Use the format YYYY-MM-DD HH:mm, e.g. 2026-12-03 18:30</span>}
    </div>
  );
}
