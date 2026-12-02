export type DatePickerMode = 'single' | 'multiple' | 'range' | 'time';

export type FlatpickrDateInput = string | Date | number;

/**
 * Normalizes a `defaultDate` prop before passing it to Flatpickr's `setDate` / `clear`.
 * Ensures empty strings or `" to "` placeholders resolve to `null` (clear) and
 * `'YYYY-MM-DD to YYYY-MM-DD'` range strings become `[from, to]` arrays.
 */
export function parseDefaultDateForFlatpickr(
  defaultDate: unknown,
  mode?: DatePickerMode,
): FlatpickrDateInput | FlatpickrDateInput[] | null {
  if (defaultDate === undefined || defaultDate === null) {
    return null;
  }

  if (typeof defaultDate === 'string') {
    const trimmed = defaultDate.trim();
    if (!trimmed || trimmed === 'to') {
      return null;
    }

    if (mode === 'range' || defaultDate.includes(' to ')) {
      const parts = defaultDate
        .split(' to ')
        .map((part) => part.trim())
        .filter(Boolean);
      return parts.length > 0 ? parts : null;
    }

    return trimmed;
  }

  if (Array.isArray(defaultDate)) {
    return defaultDate.length > 0 ? (defaultDate as FlatpickrDateInput[]) : null;
  }

  if (defaultDate instanceof Date || typeof defaultDate === 'number') {
    return defaultDate;
  }

  return null;
}
