import { getPresetDateRange, type DatePresetType } from '../../lib/vietnamDate.ts';

/**
 * Formats a start/end YYYY-MM-DD pair for Flatpickr range mode.
 * Returns empty string when either bound is missing so Flatpickr can show placeholder cleanly.
 */
export function formatDateRangeValue(fromDate?: string, toDate?: string): string {
  if (!fromDate || !toDate) {
    return '';
  }
  return `${fromDate} to ${toDate}`;
}

/**
 * Extracts `{ fromDate, toDate }` from Flatpickr's `onChange` arguments when a range selection is complete.
 * Returns `null` when the user has only clicked the start date of a range.
 */
export function parseFlatpickrRangeChange(
  selectedDates: Date[],
  dateStr: string,
): { fromDate: string; toDate: string } | null {
  if (dateStr.includes(' to ') || selectedDates.length >= 2) {
    const parts = dateStr.split(' to ').map((part) => part.trim());
    const from = parts[0];
    const to = parts[1] || parts[0];

    if (from) {
      return { fromDate: from, toDate: to || from };
    }
  }
  return null;
}

/**
 * Returns true when the current `fromDate`/`toDate` match the given Vietnam-timezone quick preset.
 */
export function isPresetActive(
  fromDate: string | undefined,
  toDate: string | undefined,
  presetType: DatePresetType,
): boolean {
  if (!fromDate || !toDate) {
    return false;
  }
  const range = getPresetDateRange(presetType);
  return range.fromDate === fromDate && range.toDate === toDate;
}
