'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import DatePicker from '@/components/form/date-picker';
import { ChevronDownIcon, ChevronUpIcon } from '@/icons';
import { COMMON_PRESETS, getPresetDateRange } from '@/lib/vietnamDate';
import {
  formatDateRangeValue,
  isPresetActive,
  parseFlatpickrRangeChange,
} from './dashboardFilterHelpers';

export interface DashboardStoreOption {
  id?: number;
  storeId?: number;
  name?: string;
  storeName?: string;
}

export interface DashboardFiltersProps {
  stores: DashboardStoreOption[];
  storesLoading: boolean;
  selectedStoreId?: number | '';
  selectedStoreIds?: number[];
  fromDate?: string;
  toDate?: string;
  onStoreChange?: (id: number | '') => void;
  onStoreIdsChange?: (ids: number[]) => void;
  onDateRangeChange?: (from: string, to: string) => void;
  /** Unique id used by the label and underlying input element. */
  datePickerId?: string;
  multiSelect?: boolean;
  /** Hide the date-range picker + presets (for reports that always use the current month). */
  hideDateRange?: boolean;
  /** Allow selecting "All stores" option in single-select mode. Defaults to true. */
  allowAllStores?: boolean;
  /** Label shown for the empty all-stores option in single-select mode. */
  allStoresLabel?: string;
  /** Optional placeholder shown inside the DatePicker when no date range is selected. */
  datePlaceholder?: string;
  /** Domain-specific filters rendered cleanly inside the same filter card. */
  extraFilters?: React.ReactNode;
  /** Custom date/period control replacing the default DatePicker & presets (e.g., Month/Year selectors). */
  customDateControl?: React.ReactNode;
  /** Optional right-aligned content on the bottom row (e.g., elapsed-days info or Reset button). */
  footerRight?: React.ReactNode;
}

const PRESETS = COMMON_PRESETS;

export default function DashboardFilters({
  stores,
  storesLoading,
  selectedStoreId,
  selectedStoreIds = [],
  fromDate = '',
  toDate = '',
  onStoreChange,
  onStoreIdsChange,
  onDateRangeChange,
  datePickerId = 'dashboard-date-range',
  multiSelect = false,
  hideDateRange = false,
  allowAllStores = true,
  allStoresLabel = 'Tất cả cửa hàng (Toàn hệ thống)',
  datePlaceholder,
  extraFilters,
  customDateControl,
  footerRight,
}: DashboardFiltersProps) {
  const dateRange = formatDateRangeValue(fromDate, toDate);

  const handleDateRangeChange = useCallback(
    (selectedDates: Date[], dateStr: string) => {
      const parsed = parseFlatpickrRangeChange(selectedDates, dateStr);
      if (parsed) {
        onDateRangeChange?.(parsed.fromDate, parsed.toDate);
      }
    },
    [onDateRangeChange],
  );

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    const range = getPresetDateRange(preset.type);
    onDateRangeChange?.(range.fromDate, range.toDate);
  };

  // State & Ref for Multi-select dropdown
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClose = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('click', handleClose);
    return () => window.removeEventListener('click', handleClose);
  }, [dropdownOpen]);

  const filteredStores = stores.filter((s) => {
    const name = (s.name || s.storeName || '').toLowerCase();
    return name.includes(searchTerm.toLowerCase());
  });

  const showPresetBar = !hideDateRange && !customDateControl;
  const showFooterRow = showPresetBar || Boolean(footerRight);

  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-5 shadow-xl shadow-gray-100/50 dark:shadow-none space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Store Selection */}
        <div className="flex flex-col gap-1.5 relative" ref={dropdownRef}>
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Cửa Hàng
          </label>

          {multiSelect ? (
            <>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                disabled={storesLoading}
                className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all outline-none disabled:opacity-50 flex items-center justify-between text-left h-[42px]"
              >
                <span className="truncate pr-2">
                  {storesLoading
                    ? 'Đang tải cửa hàng...'
                    : selectedStoreIds.length === 0
                      ? allStoresLabel
                      : `Đang chọn ${selectedStoreIds.length} cửa hàng`}
                </span>
                {dropdownOpen ? (
                  <ChevronUpIcon className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDownIcon className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {dropdownOpen && (
                <div className="absolute top-[100%] left-0 w-full mt-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl z-50 p-4 space-y-3">
                  <input
                    type="text"
                    placeholder="Tìm kiếm cửa hàng..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all outline-none"
                  />

                  <div className="flex justify-between items-center text-[11px] font-bold pb-2 border-b border-gray-100 dark:border-gray-800">
                    <button
                      type="button"
                      onClick={() => onStoreIdsChange?.([])}
                      className="text-brand-600 dark:text-brand-400 hover:opacity-85 transition-opacity font-bold"
                    >
                      Chọn tất cả (Toàn hệ thống)
                    </button>
                    {selectedStoreIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onStoreIdsChange?.([])}
                        className="text-rose-500 hover:text-rose-600 transition-colors font-bold"
                      >
                        Bỏ chọn tất cả
                      </button>
                    )}
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {filteredStores.map((s) => {
                      const storeId = Number(s.id || s.storeId || 0);
                      const storeName = s.name || s.storeName || `Cửa hàng #${storeId}`;
                      const isSelected = selectedStoreIds.includes(storeId);
                      return (
                        <label
                          key={storeId}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/40 cursor-pointer select-none text-xs font-medium transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              if (!onStoreIdsChange) return;
                              if (isSelected) {
                                onStoreIdsChange(selectedStoreIds.filter((id) => id !== storeId));
                              } else {
                                onStoreIdsChange([...selectedStoreIds, storeId]);
                              }
                            }}
                            className="rounded border-gray-300 text-brand-600 focus:ring-brand-500 w-4 h-4 cursor-pointer"
                          />
                          <span className={isSelected ? 'text-brand-600 dark:text-brand-400 font-bold' : 'text-gray-700 dark:text-gray-300'}>
                            {storeName}
                          </span>
                        </label>
                      );
                    })}
                    {filteredStores.length === 0 && (
                      <div className="text-center py-4 text-xs text-gray-400">Không tìm thấy cửa hàng</div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <select
              value={selectedStoreId ?? ''}
              onChange={(e) =>
                onStoreChange?.(e.target.value === '' ? '' : Number(e.target.value))
              }
              disabled={storesLoading}
              className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all outline-none disabled:opacity-50 h-[42px]"
            >
              {storesLoading ? (
                <option value="">Đang tải cửa hàng...</option>
              ) : (
                <>
                  {allowAllStores ? (
                    <option value="">{allStoresLabel}</option>
                  ) : (
                    <option value="" disabled>
                      -- Chọn cửa hàng --
                    </option>
                  )}
                  {stores.map((s) => {
                    const storeId = Number(s.id || s.storeId || 0);
                    const storeName = s.name || s.storeName || `Cửa hàng #${storeId}`;
                    return (
                      <option key={storeId} value={storeId}>
                        {storeName}
                      </option>
                    );
                  })}
                </>
              )}
            </select>
          )}
        </div>

        {customDateControl ? (
          <div className="md:col-span-2">{customDateControl}</div>
        ) : (
          !hideDateRange && (
            <div className="flex flex-col gap-1.5 md:col-span-2">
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
          )
        )}
      </div>

      {extraFilters && (
        <div className="pt-3 border-t border-gray-100 dark:border-gray-800/80">
          {extraFilters}
        </div>
      )}

      {showFooterRow && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800/80">
          {showPresetBar ? (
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
