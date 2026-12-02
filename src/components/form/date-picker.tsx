'use client';

import { useEffect, useRef } from 'react';
import flatpickr from 'flatpickr';
import 'flatpickr/dist/flatpickr.css';
import Label from './Label';
import { CalenderIcon } from '../../icons';
import { parseDefaultDateForFlatpickr } from './datePickerHelpers';
import Hook = flatpickr.Options.Hook;
import DateOption = flatpickr.Options.DateOption;

type PropsType = {
  id: string;
  mode?: 'single' | 'multiple' | 'range' | 'time';
  onChange?: Hook | Hook[];
  defaultDate?: DateOption;
  label?: string;
  placeholder?: string;
  altFormat?: string;
};

const VISIBLE_INPUT_CLASS =
  'h-11 w-full rounded-lg border appearance-none pl-4 pr-11 py-2.5 text-sm shadow-theme-xs placeholder:text-gray-400 focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 bg-transparent text-gray-800 border-gray-300 focus:border-brand-300 focus:ring-brand-500/20 dark:border-gray-700 dark:focus:border-brand-800';

export default function DatePicker({
  id,
  mode,
  onChange,
  label,
  defaultDate,
  placeholder,
  altFormat = 'd/m/Y',
}: PropsType) {
  const inputRef = useRef<HTMLInputElement>(null);
  const fpRef = useRef<flatpickr.Instance | null>(null);
  const onChangeRef = useRef<Hook | Hook[] | undefined>(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;

    const instance = flatpickr(el, {
      mode: mode || 'single',
      static: true,
      monthSelectorType: 'static',
      dateFormat: 'Y-m-d',
      altInput: true,
      altFormat,
      altInputClass: `${VISIBLE_INPUT_CLASS} form-control input`,
      onChange: (selectedDates, dateStr, fpInstance) => {
        const cb = onChangeRef.current;
        if (Array.isArray(cb)) {
          cb.forEach((fn) => fn(selectedDates, dateStr, fpInstance));
        } else if (cb) {
          cb(selectedDates, dateStr, fpInstance);
        }
      },
    });

    const fp = Array.isArray(instance) ? instance[0] : instance;
    fpRef.current = fp ?? null;

    return () => {
      fpRef.current = null;
      fp?.destroy();
    };
  }, [mode, altFormat]);

  useEffect(() => {
    const fp = fpRef.current;
    if (!fp) return;

    const parsed = parseDefaultDateForFlatpickr(defaultDate, mode);
    if (!parsed) {
      fp.clear(false);
      return;
    }

    fp.setDate(parsed as DateOption | DateOption[], false, 'Y-m-d');
  }, [defaultDate, mode, altFormat]);

  useEffect(() => {
    const fp = fpRef.current;
    if (fp?.altInput) {
      fp.altInput.placeholder = placeholder ?? '';
    }
  }, [placeholder, mode, altFormat]);

  return (
    <div>
      {label && <Label htmlFor={id}>{label}</Label>}

      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          placeholder={placeholder}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />

        <span className="absolute text-gray-500 -translate-y-1/2 pointer-events-none right-3 top-1/2 dark:text-gray-400">
          <CalenderIcon className="size-6" />
        </span>
      </div>
    </div>
  );
}
