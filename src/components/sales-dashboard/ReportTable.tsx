'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  parseHiddenColumnsSnapshot,
  readRawHiddenColumnsSnapshot,
  resolveInitialHiddenColumns,
  sanitizeHiddenColumns,
  subscribeHiddenColumns,
  toggleColumnVisibility,
  writeHiddenColumns,
} from './reportTableState';

export interface ReportTableColumn<T> {
  key: string;
  label: string;
  headerRender?: () => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  render: (row: T, rowIndex: number) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string | ((row: T, rowIndex: number) => string);
  sticky?: boolean;
  stickyOffsetClass?: string;
  hideable?: boolean;
  defaultHidden?: boolean;
  topSummaryRender?: () => React.ReactNode;
  topSummaryClassName?: string;
  footerRender?: () => React.ReactNode;
  footerClassName?: string;
}

export interface ReportTableProps<T> {
  tableId: string;
  columns: ReportTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string | number;
  loading?: boolean;
  loadingText?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyState?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  toolbarLeft?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  showColumnToggle?: boolean;
  columnToggleLabel?: string;
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  searchPredicate?: (row: T, term: string) => boolean;
  searchPlaceholder?: string;
  paginationMode?: 'none' | 'client' | 'server';
  showPageSizeSelector?: boolean;
  pageSizeOptions?: number[];
  defaultPageSize?: number;
  currentPage?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  itemLabel?: string;
  topSummaryRow?: boolean;
  topSummaryRowClassName?: string;
  footerRow?: boolean;
  footerRowClassName?: string;
  rowClassName?: (row: T, index: number) => string;
  onRowClick?: (row: T, index: number) => void;
  isRowExpanded?: (row: T, index: number) => boolean;
  renderExpandedRow?: (row: T, visibleColumnCount: number, index: number) => React.ReactNode;
  containerClassName?: string;
  maxHeightClassName?: string;
}

function getAlignClass(align?: 'left' | 'center' | 'right'): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}

export function ReportTable<T>({
  tableId,
  columns,
  data,
  rowKey,
  loading = false,
  loadingText = 'Đang tải dữ liệu...',
  emptyTitle = 'Không tìm thấy dữ liệu',
  emptyDescription = 'Không có bản ghi nào khớp với điều kiện đã chọn.',
  emptyState,
  title,
  subtitle,
  toolbarLeft,
  toolbarRight,
  showColumnToggle = true,
  columnToggleLabel = 'Chọn cột',
  search,
  searchPredicate,
  searchPlaceholder = 'Tìm kiếm...',
  paginationMode = 'none',
  showPageSizeSelector = true,
  pageSizeOptions = [10, 20, 50, 100],
  defaultPageSize = 20,
  currentPage = 1,
  totalPages = 1,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'dòng',
  topSummaryRow = false,
  topSummaryRowClassName,
  footerRow = false,
  footerRowClassName,
  rowClassName,
  onRowClick,
  isRowExpanded,
  renderExpandedRow,
  containerClassName = '',
  maxHeightClassName = '',
}: ReportTableProps<T>) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [internalSearch, setInternalSearch] = useState('');
  const [clientPage, setClientPage] = useState(1);
  const [clientPageSize, setClientPageSize] = useState(defaultPageSize);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Subscribe to localStorage via useSyncExternalStore so SSR & first hydration match defaultHidden.
  const hydratedStorageSnapshot = useSyncExternalStore(
    (onStoreChange) => subscribeHiddenColumns(tableId, onStoreChange),
    () => readRawHiddenColumnsSnapshot(tableId),
    () => null,
  );

  // Close column toggle dropdown on outside click or Escape key.
  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  const effectiveHiddenColumns = useMemo(() => {
    const parsed = parseHiddenColumnsSnapshot(hydratedStorageSnapshot);
    if (parsed !== null) {
      return sanitizeHiddenColumns(columns, parsed);
    }
    return resolveInitialHiddenColumns(columns);
  }, [columns, hydratedStorageSnapshot]);

  const hiddenSet = useMemo(() => new Set(effectiveHiddenColumns), [effectiveHiddenColumns]);

  const visibleColumns = useMemo(
    () => columns.filter((col) => !hiddenSet.has(col.key)),
    [columns, hiddenSet],
  );

  const hideableColumns = useMemo(
    () => columns.filter((col) => col.hideable !== false),
    [columns],
  );

  const handleToggleColumn = (key: string) => {
    const parsed = parseHiddenColumnsSnapshot(readRawHiddenColumnsSnapshot(tableId));
    const currentRaw = parsed ?? resolveInitialHiddenColumns(columns);
    const nextHidden = toggleColumnVisibility(columns, currentRaw, key);
    writeHiddenColumns(tableId, nextHidden);
  };

  const handleShowAllColumns = () => {
    writeHiddenColumns(tableId, []);
  };

  const activeSearchValue = search ? search.value : internalSearch;
  const handleSearchChange = (value: string) => {
    if (search) {
      search.onChange(value);
    } else {
      setInternalSearch(value);
    }
    if (paginationMode === 'client') {
      setClientPage(1);
    }
  };

  const searchedData = useMemo(() => {
    if (!searchPredicate) return data;
    const trimmed = activeSearchValue.trim().toLowerCase();
    if (!trimmed) return data;
    return data.filter((row) => searchPredicate(row, trimmed));
  }, [data, searchPredicate, activeSearchValue]);

  const activePageSize = paginationMode === 'server' ? (pageSize ?? defaultPageSize) : clientPageSize;
  const clientTotalPages =
    paginationMode === 'client'
      ? Math.max(1, Math.ceil(searchedData.length / Math.max(1, activePageSize)))
      : 1;
  const safeClientPage = Math.min(clientPage, clientTotalPages);

  const activePage = paginationMode === 'server' ? currentPage : safeClientPage;
  const activeTotalPages =
    paginationMode === 'server' ? Math.max(1, totalPages) : clientTotalPages;
  const activeTotalItems =
    paginationMode === 'server' ? (totalItems ?? searchedData.length) : searchedData.length;

  const displayRows = useMemo(() => {
    if (paginationMode !== 'client') return searchedData;
    const start = (safeClientPage - 1) * activePageSize;
    return searchedData.slice(start, start + activePageSize);
  }, [paginationMode, searchedData, safeClientPage, activePageSize]);

  const showSearchInput = Boolean(search || searchPredicate);
  const showColumnMenu = showColumnToggle && hideableColumns.length > 0;
  const showToolbar = Boolean(
    title ||
      subtitle ||
      toolbarLeft ||
      toolbarRight ||
      showSearchInput ||
      (paginationMode !== 'none' && showPageSizeSelector) ||
      showColumnMenu,
  );

  const handlePageSizeSelect = (nextSize: number) => {
    if (paginationMode === 'server') {
      onPageSizeChange?.(nextSize);
      return;
    }
    setClientPageSize(nextSize);
    setClientPage(1);
  };

  const handlePrevPage = () => {
    if (paginationMode === 'server') {
      onPageChange?.(Math.max(1, activePage - 1));
      return;
    }
    setClientPage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    if (paginationMode === 'server') {
      onPageChange?.(Math.min(activeTotalPages, activePage + 1));
      return;
    }
    setClientPage((prev) => Math.min(activeTotalPages, prev + 1));
  };

  const hasLeftControls = showSearchInput || Boolean(toolbarLeft);
  const titleBlock =
    title || subtitle ? (
      <div className="flex flex-col gap-0.5">
        {title && (
          <div className="text-base font-bold text-gray-900 dark:text-gray-100">{title}</div>
        )}
        {subtitle && (
          <div className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</div>
        )}
      </div>
    ) : null;

  return (
    <div className={`space-y-3 ${containerClassName}`}>
      {showToolbar && (
        <div className="flex flex-col gap-3">
          {titleBlock && hasLeftControls && titleBlock}

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {hasLeftControls ? (
                <>
                  {showSearchInput && (
                    <input
                      type="text"
                      value={activeSearchValue}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder={search?.placeholder ?? searchPlaceholder}
                      className="w-full sm:w-64 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2 text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:ring-2 focus:ring-[#00a651]/20 focus:border-[#00a651] outline-none"
                    />
                  )}
                  {toolbarLeft}
                </>
              ) : (
                titleBlock
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {paginationMode !== 'none' && showPageSizeSelector && (
                <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                  <span>Hiển thị</span>
                  <select
                    value={activePageSize}
                    onChange={(e) => handlePageSizeSelect(Number(e.target.value))}
                    className="border border-gray-300 dark:border-gray-700 rounded-lg px-2 py-1 text-sm text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 outline-none focus:border-[#00a651]"
                  >
                    {pageSizeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option} {itemLabel}
                      </option>
                    ))}
                  </select>
                  <span>
                    / <b>{activeTotalItems}</b>
                  </span>
                </div>
              )}

              {toolbarRight}

              {showColumnMenu && (
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setDropdownOpen((open) => !open)}
                    aria-expanded={dropdownOpen}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/70 transition-colors"
                  >
                    <span>{columnToggleLabel}</span>
                    {effectiveHiddenColumns.length > 0 && (
                      <span className="inline-flex items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 text-[11px] font-semibold text-[#00a651] dark:text-emerald-400">
                        -{effectiveHiddenColumns.length}
                      </span>
                    )}
                    <svg
                      className={`h-4 w-4 text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 shadow-xl">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100 dark:border-gray-800">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Hiển thị cột
                        </span>
                        <button
                          type="button"
                          onClick={handleShowAllColumns}
                          disabled={effectiveHiddenColumns.length === 0}
                          className="text-xs font-semibold text-[#00a651] hover:underline disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
                        >
                          Hiện tất cả
                        </button>
                      </div>
                      <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                        {hideableColumns.map((col) => {
                          const isVisible = !hiddenSet.has(col.key);
                          const isLastVisible = isVisible && visibleColumns.length <= 1;
                          return (
                            <label
                              key={col.key}
                              className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors ${
                                isLastVisible
                                  ? 'cursor-not-allowed opacity-60 text-gray-400 dark:text-gray-500'
                                  : 'cursor-pointer text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isVisible}
                                disabled={isLastVisible}
                                onChange={() => handleToggleColumn(col.key)}
                                className="h-4 w-4 rounded border-gray-300 text-[#00a651] focus:ring-[#00a651]"
                              />
                              <span className="truncate">{col.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 rounded-2xl shadow-xl shadow-gray-100/50 dark:shadow-none overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="animate-spin rounded-full h-9 w-9 border-t-2 border-b-2 border-[#00a651]" />
            <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">{loadingText}</p>
          </div>
        ) : displayRows.length === 0 ? (
          emptyState ? (
            <>{emptyState}</>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              <h3 className="text-base font-bold text-gray-700 dark:text-gray-300">{emptyTitle}</h3>
              {emptyDescription && (
                <p className="text-sm text-gray-400 dark:text-gray-500 max-w-md mt-1">
                  {emptyDescription}
                </p>
              )}
            </div>
          )
        ) : (
          <div
            className={`overflow-x-auto ${paginationMode !== 'none' ? 'rounded-t-2xl' : 'rounded-2xl'} ${maxHeightClassName}`}
          >
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800 text-sm">
              <thead className="bg-[#00a651] text-white">
                <tr>
                  {visibleColumns.map((col, colIndex) => {
                    const isLastCol = colIndex === visibleColumns.length - 1;
                    const stickyClass = col.sticky
                      ? `sticky ${col.stickyOffsetClass ?? 'left-0'} z-20 bg-[#00a651]`
                      : '';
                    return (
                      <th
                        key={col.key}
                        className={`px-4 py-3.5 font-semibold whitespace-nowrap first:rounded-tl-2xl last:rounded-tr-2xl ${getAlignClass(col.align)} ${
                          isLastCol ? '' : 'border-r border-[#009045]'
                        } ${stickyClass} ${col.headerClassName ?? ''}`}
                      >
                        {col.headerRender ? col.headerRender() : col.label}
                      </th>
                    );
                  })}
                </tr>

              {topSummaryRow && (
                <tr
                  className={
                    topSummaryRowClassName ??
                    'bg-amber-50 dark:bg-amber-950/30 text-gray-800 dark:text-gray-100 font-bold border-b border-gray-200 dark:border-gray-800'
                  }
                >
                  {visibleColumns.map((col, colIndex) => {
                    const isLastCol = colIndex === visibleColumns.length - 1;
                    const stickyClass = col.sticky
                      ? `sticky ${col.stickyOffsetClass ?? 'left-0'} z-20 bg-amber-50 dark:bg-amber-950`
                      : '';
                    return (
                      <th
                        key={col.key}
                        className={`px-4 py-2.5 whitespace-nowrap ${getAlignClass(col.align)} ${
                          isLastCol ? '' : 'border-r border-amber-200/70 dark:border-amber-900/50'
                        } ${stickyClass} ${col.topSummaryClassName ?? ''}`}
                      >
                        {col.topSummaryRender ? col.topSummaryRender() : null}
                      </th>
                    );
                  })}
                </tr>
              )}
            </thead>

            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-800">
              {displayRows.map((row, rowIndex) => {
                const expanded = Boolean(isRowExpanded?.(row, rowIndex) && renderExpandedRow);
                const customRowCls = rowClassName ? rowClassName(row, rowIndex) : '';
                return (
                  <React.Fragment key={rowKey(row, rowIndex)}>
                    <tr
                      onClick={onRowClick ? () => onRowClick(row, rowIndex) : undefined}
                      className={`group hover:bg-gray-50/55 dark:hover:bg-gray-800/30 transition-colors ${
                        onRowClick ? 'cursor-pointer' : ''
                      } ${customRowCls}`}
                    >
                      {visibleColumns.map((col, colIndex) => {
                        const isLastCol = colIndex === visibleColumns.length - 1;
                        const stickyClass = col.sticky
                          ? `sticky ${col.stickyOffsetClass ?? 'left-0'} z-10 bg-white dark:bg-gray-900 group-hover:bg-gray-50 dark:group-hover:bg-gray-800`
                          : '';
                        const resolvedCellClass =
                          typeof col.cellClassName === 'function'
                            ? col.cellClassName(row, rowIndex)
                            : (col.cellClassName ?? '');
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-3 ${getAlignClass(col.align)} ${
                              isLastCol ? '' : 'border-r border-gray-200 dark:border-gray-800'
                            } ${stickyClass} ${resolvedCellClass}`}
                          >
                            {col.render(row, rowIndex)}
                          </td>
                        );
                      })}
                    </tr>
                    {expanded && renderExpandedRow?.(row, visibleColumns.length, rowIndex)}
                  </React.Fragment>
                );
              })}
            </tbody>

            {footerRow && (
              <tfoot>
                <tr
                  className={
                    footerRowClassName ??
                    'bg-gray-50 dark:bg-gray-800/70 font-bold text-gray-900 dark:text-gray-100 border-t-2 border-gray-200 dark:border-gray-700'
                  }
                >
                  {visibleColumns.map((col, colIndex) => {
                    const isLastCol = colIndex === visibleColumns.length - 1;
                    const stickyClass = col.sticky
                      ? `sticky ${col.stickyOffsetClass ?? 'left-0'} z-10 bg-gray-50 dark:bg-gray-800`
                      : '';
                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3 ${getAlignClass(col.align)} ${
                          isLastCol ? '' : 'border-r border-gray-200 dark:border-gray-800'
                        } ${stickyClass} ${col.footerClassName ?? ''}`}
                      >
                        {col.footerRender ? col.footerRender() : null}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {!loading && displayRows.length > 0 && paginationMode !== 'none' && (
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 px-5 py-3.5 border-t border-gray-100 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-800/20">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Trang <b>{activePage}</b> / <b>{activeTotalPages}</b>
          </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevPage}
                disabled={activePage <= 1}
                className="border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-lg px-3.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Trang Trước
              </button>
              <button
                type="button"
                onClick={handleNextPage}
                disabled={activePage >= activeTotalPages}
                className="border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-lg px-3.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Trang Sau
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ReportTable;
