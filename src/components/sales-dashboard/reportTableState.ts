/**
 * Pure state and storage helpers for ReportTable column visibility persistence.
 */

export const REPORT_TABLE_STORAGE_PREFIX = 'ribms_report_table_cols:';

export interface ReportColumnVisibilityMeta {
  key: string;
  hideable?: boolean;
  defaultHidden?: boolean;
}

export function getStorageKey(tableId: string): string {
  return `${REPORT_TABLE_STORAGE_PREFIX}${tableId}`;
}

function dedupeKeys(keys: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const key of keys) {
    if (!seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }
  return result;
}

/**
 * Guarantees at least one column remains visible when columns is non-empty.
 */
function enforceAtLeastOneVisible(
  columns: readonly ReportColumnVisibilityMeta[],
  hiddenKeys: readonly string[],
): string[] {
  if (columns.length === 0) return [];
  const deduped = dedupeKeys(hiddenKeys);
  const hiddenSet = new Set(deduped);
  const visibleCount = columns.filter((col) => !hiddenSet.has(col.key)).length;
  if (visibleCount >= 1) return deduped;

  // Keep the first column visible if every column was marked hidden.
  const firstKey = columns[0].key;
  return deduped.filter((key) => key !== firstKey);
}

export function resolveInitialHiddenColumns(
  columns: readonly ReportColumnVisibilityMeta[],
): string[] {
  const initial = columns
    .filter((col) => col.hideable !== false && col.defaultHidden === true)
    .map((col) => col.key);
  return enforceAtLeastOneVisible(columns, initial);
}

export function sanitizeHiddenColumns(
  columns: readonly ReportColumnVisibilityMeta[],
  persistedKeys: unknown,
): string[] {
  if (!Array.isArray(persistedKeys)) return [];
  const hideableKeys = new Set(
    columns.filter((col) => col.hideable !== false).map((col) => col.key),
  );
  const valid = persistedKeys.filter(
    (key): key is string => typeof key === 'string' && hideableKeys.has(key),
  );
  return enforceAtLeastOneVisible(columns, valid);
}

export function toggleColumnVisibility(
  columns: readonly ReportColumnVisibilityMeta[],
  currentHidden: readonly string[],
  key: string,
): string[] {
  const target = columns.find((col) => col.key === key);
  if (!target || target.hideable === false) {
    return sanitizeHiddenColumns(columns, currentHidden);
  }

  const sanitized = sanitizeHiddenColumns(columns, currentHidden);
  const isCurrentlyHidden = sanitized.includes(key);

  if (isCurrentlyHidden) {
    return sanitized.filter((item) => item !== key);
  }

  const visibleCount = columns.filter((col) => !sanitized.includes(col.key)).length;
  if (visibleCount <= 1) {
    return sanitized;
  }

  return enforceAtLeastOneVisible(columns, [...sanitized, key]);
}

function resolveDefaultStorage(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): Pick<Storage, 'getItem' | 'setItem'> | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const storageListeners = new Map<string, Set<() => void>>();

function notifyStorageListeners(tableId: string): void {
  const listeners = storageListeners.get(tableId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeHiddenColumns(
  tableId: string,
  onStoreChange: () => void,
): () => void {
  let listeners = storageListeners.get(tableId);
  if (!listeners) {
    listeners = new Set();
    storageListeners.set(tableId, listeners);
  }
  listeners.add(onStoreChange);

  const storageKey = getStorageKey(tableId);
  const handleWindowStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === storageKey) {
      onStoreChange();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleWindowStorage);
  }

  return () => {
    listeners?.delete(onStoreChange);
    if (listeners && listeners.size === 0) {
      storageListeners.delete(tableId);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleWindowStorage);
    }
  };
}

export function readRawHiddenColumnsSnapshot(
  tableId: string,
  storage?: Pick<Storage, 'getItem'> | null,
): string | null {
  const targetStorage = storage !== undefined ? storage : resolveDefaultStorage();
  if (!targetStorage) return null;
  try {
    return targetStorage.getItem(getStorageKey(tableId));
  } catch {
    return null;
  }
}

export function parseHiddenColumnsSnapshot(raw: string | null): string[] | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return dedupeKeys(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return null;
  }
}

export function readHiddenColumns(
  tableId: string,
  storage?: Pick<Storage, 'getItem'> | null,
): string[] | null {
  return parseHiddenColumnsSnapshot(readRawHiddenColumnsSnapshot(tableId, storage));
}

export function writeHiddenColumns(
  tableId: string,
  hiddenKeys: readonly string[],
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const targetStorage =
    storage !== undefined
      ? storage
      : resolveDefaultStorage();
  if (!targetStorage) return;

  try {
    targetStorage.setItem(getStorageKey(tableId), JSON.stringify(dedupeKeys(hiddenKeys)));
    if (storage === undefined) {
      notifyStorageListeners(tableId);
    }
  } catch {
    // Ignore quota or restricted storage errors so UI remains usable.
  }
}
