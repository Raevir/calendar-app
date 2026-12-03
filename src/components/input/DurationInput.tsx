import React, { useRef, useState, useEffect } from "react";

interface DurationInputProps {
  value: string;
  /** Receives a local "YYYY-MM-DDTHH:mm" value, like <input type="datetime-local">. */
  onChange: (localValue: string) => void;
  className?: string;
  disabled?: boolean;
}

// Utility helpers
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function DurationInput({ 
  value, 
  onChange, 
  className = "",
  disabled = false 
}: DurationInputProps) {
  const [days, setDays] = useState(0);
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(0);
  
  const refs = {
    days: useRef<HTMLInputElement | null>(null),
    hours: useRef<HTMLInputElement | null>(null),
    minutes: useRef<HTMLInputElement | null>(null),
  };

  useEffect(() => {
    if (!value) {
      setDays(0);
      setHours(0);
      setMinutes(0);
      return;
    }
    
    const now = new Date();
    const target = new Date(value);
    
    const nowDate = new Date(now);
    nowDate.setHours(0, 0, 0, 0);
    const targetDate = new Date(target);
    targetDate.setHours(0, 0, 0, 0);
    
    const dayDiff = Math.round((targetDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60 * 24));
    
    const targetTime = target.getHours() * 60 + target.getMinutes();
    const nowTime = now.getHours() * 60 + now.getMinutes();
    
    let totalMinutes = targetTime - nowTime;
    let finalDays = dayDiff;
    
    if (totalMinutes < 0) {
      finalDays -= 1;
      totalMinutes += 24 * 60;
    }
    
    setDays(finalDays);
    setHours(Math.floor(totalMinutes / 60));
    setMinutes(totalMinutes % 60);
  }, [value]);

  // Update input fields when internal state changes
  useEffect(() => {
    if (refs.days.current) {
      refs.days.current.value = days > 0 ? String(days) : '';
    }
    if (refs.hours.current) {
      refs.hours.current.value = hours > 0 ? String(hours) : '';
    }
    if (refs.minutes.current) {
      refs.minutes.current.value = minutes > 0 ? String(minutes) : '';
    }
  }, [days, hours, minutes]);

  // Helper to push the composed value back to parent as a local datetime-local value
  const emit = (d: number, h: number, m: number) => {
    const now = new Date();
    
    // Create a new date by adding each component separately
    const targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() + (isNaN(d) ? 0 : clamp(d, 0, 365)));
    targetDate.setHours(targetDate.getHours() + (isNaN(h) ? 0 : clamp(h, 0, 23)));
    targetDate.setMinutes(targetDate.getMinutes() + (isNaN(m) ? 0 : clamp(m, 0, 59)));
    
    const year = targetDate.getFullYear();
    const month = String(targetDate.getMonth() + 1).padStart(2, '0');
    const day = String(targetDate.getDate()).padStart(2, '0');
    const hours = String(targetDate.getHours()).padStart(2, '0');
    const minutes = String(targetDate.getMinutes()).padStart(2, '0');
    onChange(`${year}-${month}-${day}T${hours}:${minutes}`);
  };

  // When user types into a field
  const handleInput = (field: keyof typeof refs, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!refs[field].current) return;

    const input = refs[field].current!;
    const maxLen = field === "days" ? 3 : 2;
    const valueStr = digits.slice(0, maxLen);

    // Update the input field visually
    input.value = valueStr;

    // Update internal state
    const numValue = valueStr ? parseInt(valueStr) : 0;
    
    switch(field) {
      case 'days':
        setDays(numValue);
        break;
      case 'hours':
        setHours(numValue);
        break;
      case 'minutes':
        setMinutes(numValue);
        break;
    }

    // Move to next field when filled
    if (valueStr.length === maxLen) {
      if (field === "days") refs.hours.current?.focus();
      if (field === "hours") refs.minutes.current?.focus();
    }

    // Only emit if we have a complete set of values
    const newDays = field === 'days' ? numValue : days;
    const newHours = field === 'hours' ? numValue : hours;
    const newMinutes = field === 'minutes' ? numValue : minutes;
    
    emit(newDays, newHours, newMinutes);
  };

  // Arrow up/down increments
  const handleArrow = (field: keyof typeof refs, dir: 1 | -1) => {
    const cur = refs[field].current;
    if (!cur) return;
    
    const currentValue = field === 'days' ? days : field === 'hours' ? hours : minutes;
    
    let min = 0;
    let max = field === "days" ? 365 : field === "hours" ? 23 : 59;
    let next = currentValue + dir;
    
    if (next > max) next = max;
    if (next < min) next = min;
    
    // Update internal state
    switch(field) {
      case 'days':
        setDays(next);
        break;
      case 'hours':
        setHours(next);
        break;
      case 'minutes':
        setMinutes(next);
        break;
    }
    
    // Update input field
    cur.value = next > 0 ? String(next) : '';

    emit(
      field === 'days' ? next : days,
      field === 'hours' ? next : hours,
      field === 'minutes' ? next : minutes
    );
  };

  // On blur, ensure values are clamped
  const handleBlur = (field: keyof typeof refs) => {
    const cur = refs[field].current;
    if (!cur) return;
    
    const currentValue = field === 'days' ? days : field === 'hours' ? hours : minutes;
    
    if (cur.value === '') {
      // If empty, set to 0
      switch(field) {
        case 'days':
          setDays(0);
          break;
        case 'hours':
          setHours(0);
          break;
        case 'minutes':
          setMinutes(0);
          break;
      }
    } else {
      // Ensure it's within bounds
      let max = field === "days" ? 365 : field === "hours" ? 23 : 59;
      const clamped = clamp(currentValue, 0, max);
      
      if (clamped !== currentValue) {
        switch(field) {
          case 'days':
            setDays(clamped);
            break;
          case 'hours':
            setHours(clamped);
            break;
          case 'minutes':
            setMinutes(clamped);
            break;
        }
        cur.value = clamped > 0 ? String(clamped) : '';
        emit(
          field === 'days' ? clamped : days,
          field === 'hours' ? clamped : hours,
          field === 'minutes' ? clamped : minutes
        );
      }
    }
  };

  // Handle paste
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text").trim();

    // Parse pasted text
    const daysHoursMinutes = /^(?:(\d+)\s*d(?:ays?)?)?\s*(?:(\d+)\s*h(?:ours?)?)?\s*(?:(\d+)\s*m(?:in(?:utes?)?)?)?$/i;
    const colonFormat = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/;
    const justHours = /^(\d+(?:\.\d+)?)\s*h$/i;

    let d = 0, h = 0, m = 0;

    if (colonFormat.test(text)) {
      const match = text.match(colonFormat);
      if (match) {
        d = 0;
        h = parseInt(match[1] || '0') || 0;
        m = parseInt(match[2]) || 0;
        if (m >= 60 && h === 0) {
          h = Math.floor(m / 60);
          m = m % 60;
        }
      }
    } else if (justHours.test(text)) {
      const match = text.match(justHours);
      if (match) {
        const hoursFloat = parseFloat(match[1]);
        h = Math.floor(hoursFloat);
        m = Math.round((hoursFloat - h) * 60);
      }
    } else {
      const match = text.match(daysHoursMinutes);
      if (match) {
        d = parseInt(match[1] || '0') || 0;
        h = parseInt(match[2] || '0') || 0;
        m = parseInt(match[3] || '0') || 0;
      }
    }

    // Clamp values
    d = clamp(d, 0, 365);
    h = clamp(h, 0, 23);
    m = clamp(m, 0, 59);

    // Update state
    setDays(d);
    setHours(h);
    setMinutes(m);

    emit(d, h, m);
  };

  // Handle keyboard navigation
  const handleKeyDown = (
    field: keyof typeof refs,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleArrow(field, 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleArrow(field, -1);
    } else if (e.key === ':' || e.key === '.' || e.key === ' ') {
      e.preventDefault();
      if (field === 'days') refs.hours.current?.focus();
      if (field === 'hours') refs.minutes.current?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      refs.minutes.current?.blur();
    }
  };

  return (
    <div className={`inline-flex items-center space-x-1 ${className}`}>
      {/* Days */}
      <div className="flex items-center bg-gray-800 rounded px-1 py-1 border-2 border-black">
        <input
          ref={refs.days}
          type="text"
          inputMode="numeric"
          pattern="\d*"
          maxLength={3}
          defaultValue={days > 0 ? String(days) : ''}
          onInput={(e) => handleInput("days", (e.target as HTMLInputElement).value)}
          onBlur={() => handleBlur("days")}
          onKeyDown={(e) => handleKeyDown('days', e)}
          onPaste={handlePaste}
          disabled={disabled}
          className="w-7 bg-transparent text-white text-xs text-center border-none focus:outline-none focus:ring-1 focus:ring-blue-500 rounded"
          placeholder="0"
          aria-label="Days"
        />
        <span className="text-gray-400 text-xs">d</span>
      </div>

      {/* Hours */}
      <div className="flex items-center bg-gray-800 rounded px-1 py-1 border-2 border-black">
        <input
          ref={refs.hours}
          type="text"
          inputMode="numeric"
          pattern="\d*"
          maxLength={2}
          defaultValue={hours > 0 ? String(hours) : ''}
          onInput={(e) => handleInput("hours", (e.target as HTMLInputElement).value)}
          onBlur={() => handleBlur("hours")}
          onKeyDown={(e) => handleKeyDown('hours', e)}
          onPaste={handlePaste}
          disabled={disabled}
          className="w-7 bg-transparent text-white text-xs text-center border-none focus:outline-none focus:ring-1 focus:ring-blue-500 rounded"
          placeholder="0"
          aria-label="Hours"
        />
        <span className="text-gray-400 text-xs">h</span>
      </div>

      {/* Minutes */}
      <div className="flex items-center bg-gray-800 rounded px-1 py-1 border-2 border-black">
        <input
          ref={refs.minutes}
          type="text"
          inputMode="numeric"
          pattern="\d*"
          maxLength={2}
          defaultValue={minutes > 0 ? String(minutes) : ''}
          onInput={(e) => handleInput("minutes", (e.target as HTMLInputElement).value)}
          onBlur={() => handleBlur("minutes")}
          onKeyDown={(e) => handleKeyDown('minutes', e)}
          onPaste={handlePaste}
          disabled={disabled}
          className="w-7 bg-transparent text-white text-xs text-center border-none focus:outline-none focus:ring-1 focus:ring-blue-500 rounded"
          placeholder="0"
          aria-label="Minutes"
        />
        <span className="text-gray-400 text-xs">m</span>
      </div>
    </div>
  );
}