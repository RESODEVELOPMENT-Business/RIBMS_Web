'use client';

import React, { useCallback } from 'react';
import DatePicker from '@/components/form/date-picker';
import { COMMON_PRESETS, getPresetDateRange } from '@/lib/vietnamDate';
import {
  formatDateRangeValue,
  isPresetActive,
  parseFlatpickrRangeChange,
} from './dashboardFilterHelpers';

export interface StoreDateFilterProps {
  fromDate: string;
  toDate: string;
  onDateRangeChange: (from: string, to: string) => void;
  datePickerId: string;
  hideDateRange?: boolean;
  /** Optional placeholder shown inside the DatePicker when no date range is selected. */
  datePlaceholder?: string;
  /** Domain-specific filters rendered cleanly inside the same filter card. */
  extraFilters?: React.ReactNode;
  /** Optional right-aligned content on the preset footer row. */
  footerRight?: React.ReactNode;
}

const PRESETS = COMMON_PRESETS;

/**
 * Simplified date-only filter bar for store-level dashboard and order pages.
 * No store selector needed since storeId comes from auth.
 */
export default function StoreDateFilter({
  fromDate,
  toDate,
  onDateRangeChange,
  datePickerId,
  hideDateRange = false,
  datePlaceholder,
  extraFilters,
  footerRight,
}: StoreDateFilterProps) {
  const dateRange = formatDateRangeValue(fromDate, toDate);

  const handleDateRangeChange = useCallback(
    (selectedDates: Date[], dateStr: string) => {
      const parsed = parseFlatpickrRangeChange(selectedDates, dateStr);
      if (parsed) {
        onDateRangeChange(parsed.fromDate, parsed.toDate);
      }
    },
    [onDateRangeChange],
  );

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    const range = getPresetDateRange(preset.type);
    onDateRangeChange(range.fromDate, range.toDate);
  };

  if (hideDateRange && !extraFilters && !footerRight) return null;

  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-5 shadow-xl shadow-gray-100/50 dark:shadow-none space-y-4">
      {!hideDateRange && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={datePickerId}
            className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500"
          >
            Khoảng Thời Gian
          </label>
          <DatePicker
            id={datePickerId}
            mode="range"
            defaultDate={dateRange}
            placeholder={datePlaceholder}
            onChange={handleDateRangeChange}
          />
        </div>
      )}

      {extraFilters && (
        <div className={!hideDateRange ? 'pt-3 border-t border-gray-100 dark:border-gray-800/80' : ''}>
          {extraFilters}
        </div>
      )}

      {(!hideDateRange || footerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800/80">
          {!hideDateRange ? (
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => {
                const active = isPresetActive(fromDate, toDate, p.type);
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-brand-50 text-brand-700 border border-brand-200 dark:bg-brand-950/50 dark:text-brand-300 dark:border-brand-800'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700 dark:text-gray-200 border border-transparent'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}

          {footerRight && <div className="ml-auto">{footerRight}</div>}
        </div>
      )}
    </div>
  );
}
