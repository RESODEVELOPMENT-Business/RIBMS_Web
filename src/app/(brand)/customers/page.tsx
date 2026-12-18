'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import DatePicker from '@/components/form/date-picker';
import { ReportTable, type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';
import ExportExcelButton from '@/app/(brand)/sales-dashboard/components/ExportExcelButton';
import { exportSheetsToExcel } from '@/app/(brand)/sales-dashboard/utils/excelExport';
import { getBrands } from '@/services/brands';
import {
  buildCustomerDetailHref,
  formatVnDate,
  formatVnDateTime,
  formatVndCurrency,
  getBrandCustomerFilterOptions,
  getBrandCustomers,
  mapCustomersToExcelRows,
  type BrandCustomerDirectoryItem,
  type BrandCustomerFilterOptions,
  type BrandCustomersQueryParams,
} from '@/services/brandCustomers';
import { useAuthStore } from '@/store/authStore';
import { IssueCustomerVoucherModal } from './_components/IssueCustomerVoucherModal';

interface BrandSummary {
  id: number;
  name: string;
}

function parseBrandsResponse(raw: unknown): BrandSummary[] {
  const root = raw as Record<string, unknown> | null;
  const data = (root?.data ?? root) as Record<string, unknown> | unknown[] | null;
  const list = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown>)?.items)
      ? ((data as Record<string, unknown>).items as unknown[])
      : [];

  return list
    .map((item) => {
      const rec = item as Record<string, unknown>;
      const id = Number(rec.id ?? rec.Id ?? 0);
      const name = String(rec.brandName ?? rec.BrandName ?? rec.name ?? `Brand #${id}`);
      return { id, name };
    })
    .filter((b) => b.id > 0);
}

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const EMPTY_PRODUCTS: BrandCustomerFilterOptions['products'] = [];

function BrandCustomersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isAdmin = user?.role === 'Administrator';

  const queryBrandId = Number(searchParams.get('brandId') ?? 0);
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<number | undefined>(
    queryBrandId > 0 ? queryBrandId : undefined,
  );

  const [filterOptions, setFilterOptions] = useState<BrandCustomerFilterOptions | null>(null);
  const [items, setItems] = useState<BrandCustomerDirectoryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [tierId, setTierId] = useState<number | ''>('');
  const [manualOnly, setManualOnly] = useState(false);
  const [storeId, setStoreId] = useState<number | ''>('');
  const [productId, setProductId] = useState<number | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePickerKey, setDatePickerKey] = useState(0);
  const [minSpend, setMinSpend] = useState('');
  const [maxSpend, setMaxSpend] = useState('');
  const [minOrders, setMinOrders] = useState('');
  const [debouncedMinSpend, setDebouncedMinSpend] = useState('');
  const [debouncedMaxSpend, setDebouncedMaxSpend] = useState('');
  const [debouncedMinOrders, setDebouncedMinOrders] = useState('');
  const [inactiveDays, setInactiveDays] = useState<number | ''>('');
  const [sortBy, setSortBy] = useState<BrandCustomersQueryParams['sortBy']>('lastOrderAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);

  // Request sequence guard to ignore stale responses
  const customersReqIdRef = useRef(0);

  // Single voucher modal
  const [voucherTarget, setVoucherTarget] = useState<BrandCustomerDirectoryItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedMinSpend(minSpend);
      setDebouncedMaxSpend(maxSpend);
      setDebouncedMinOrders(minOrders);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [minSpend, maxSpend, minOrders]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAdmin) {
      setSelectedBrandId(user?.brandId ?? undefined);
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await getBrands(1, 100);
        const parsed = parseBrandsResponse(res);
        if (!active) return;
        setBrands(parsed);
        if (parsed.length > 0) {
          setSelectedBrandId((prev) => {
            if (prev && parsed.some((b) => b.id === prev)) return prev;
            if (queryBrandId > 0 && parsed.some((b) => b.id === queryBrandId)) return queryBrandId;
            return parsed[0].id;
          });
        }
      } catch (err) {
        console.error('Failed to load brands:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [isHydrated, isAdmin, user?.brandId, queryBrandId]);

  const effectiveBrandId = isAdmin ? selectedBrandId : (user?.brandId ?? filterOptions?.brandId);

  useEffect(() => {
    if (!isHydrated) return;
    if (isAdmin && !selectedBrandId) return;
    let active = true;
    (async () => {
      try {
        const opts = await getBrandCustomerFilterOptions(isAdmin ? selectedBrandId : undefined);
        if (active) setFilterOptions(opts);
      } catch (err) {
        console.error('Failed to load filter options:', err);
        if (active) toast.error('Không thể tải bộ lọc cửa hàng / món / hạng.');
      }
    })();
    return () => {
      active = false;
    };
  }, [isHydrated, isAdmin, selectedBrandId]);

  const parsedMinSpend = debouncedMinSpend !== '' ? Number(debouncedMinSpend) : undefined;
  const parsedMaxSpend = debouncedMaxSpend !== '' ? Number(debouncedMaxSpend) : undefined;
  const parsedMinOrders = debouncedMinOrders !== '' ? Number(debouncedMinOrders) : undefined;
  const spendRangeInvalid =
    parsedMinSpend !== undefined &&
    parsedMaxSpend !== undefined &&
    !Number.isNaN(parsedMinSpend) &&
    !Number.isNaN(parsedMaxSpend) &&
    parsedMinSpend > parsedMaxSpend;

  const queryParams = useMemo<BrandCustomersQueryParams>(() => {
    return {
      brandId: isAdmin ? selectedBrandId : undefined,
      keyword: debouncedKeyword.trim() || undefined,
      tierId: tierId ? Number(tierId) : undefined,
      manualOnly: manualOnly || undefined,
      storeId: storeId ? Number(storeId) : undefined,
      productId: productId ? Number(productId) : undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      minSpend: parsedMinSpend,
      maxSpend: parsedMaxSpend,
      minOrders: parsedMinOrders,
      inactiveDays: inactiveDays ? Number(inactiveDays) : undefined,
      sortBy,
      sortDir,
      page,
      size,
    };
  }, [
    isAdmin,
    selectedBrandId,
    debouncedKeyword,
    tierId,
    manualOnly,
    storeId,
    productId,
    fromDate,
    toDate,
    parsedMinSpend,
    parsedMaxSpend,
    parsedMinOrders,
    inactiveDays,
    sortBy,
    sortDir,
    page,
    size,
  ]);

  const fetchCustomers = useCallback(async () => {
    if (!isHydrated) return;
    if (isAdmin && !selectedBrandId) {
      setLoading(false);
      return;
    }
    if (spendRangeInvalid) {
      setLoading(false);
      return;
    }
    const reqId = ++customersReqIdRef.current;
    setLoading(true);
    try {
      const res = await getBrandCustomers(queryParams);
      if (reqId !== customersReqIdRef.current) return;
      setItems(res?.items ?? []);
      setTotalCount(res?.totalCount ?? 0);
      setTotalPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      if (reqId !== customersReqIdRef.current) return;
      const message = err instanceof Error ? err.message : 'Không thể tải danh sách khách hàng.';
      toast.error(message);
    } finally {
      if (reqId === customersReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [isHydrated, isAdmin, selectedBrandId, spendRangeInvalid, queryParams]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleResetFilters = () => {
    setKeyword('');
    setDebouncedKeyword('');
    setTierId('');
    setManualOnly(false);
    setStoreId('');
    setProductId('');
    setFromDate('');
    setToDate('');
    setDatePickerKey((k) => k + 1);
    setMinSpend('');
    setMaxSpend('');
    setMinOrders('');
    setDebouncedMinSpend('');
    setDebouncedMaxSpend('');
    setDebouncedMinOrders('');
    setInactiveDays('');
    setSortBy('lastOrderAt');
    setSortDir('desc');
    setPage(1);
  };

  const handleBrandChange = (newBrandId: number) => {
    setSelectedBrandId(newBrandId);
    setFilterOptions(null);
    setStoreId('');
    setProductId('');
    setTierId('');
    setPage(1);
  };

  const handleExportExcel = async () => {
    if (totalCount === 0) {
      toast.info('Không có khách hàng nào để xuất Excel.');
      return;
    }
    setExporting(true);
    try {
      const cap = 5000;
      const allRows: BrandCustomerDirectoryItem[] = [];
      const pageSize = 100;
      const pagesToFetch = Math.min(Math.ceil(Math.min(totalCount, cap) / pageSize), 50);

      for (let p = 1; p <= pagesToFetch; p++) {
        const res = await getBrandCustomers(
          { ...queryParams, page: p, size: pageSize },
          { skipLoading: true },
        );
        allRows.push(...(res?.items ?? []));
        if ((res?.items?.length ?? 0) < pageSize) break;
      }

      if (allRows.length === 0) {
        toast.info('Không có khách hàng nào để xuất Excel.');
        return;
      }

      if (totalCount > cap) {
        toast.info(`Đã xuất tối đa ${cap.toLocaleString('vi-VN')} khách hàng đầu tiên theo bộ lọc.`);
      }

      exportSheetsToExcel('danh-sach-khach-hang-brand', [
        {
          name: 'Khách hàng',
          rows: mapCustomersToExcelRows(allRows),
        },
      ]);
      toast.success(`Đã xuất ${allRows.length.toLocaleString('vi-VN')} khách hàng ra Excel.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Xuất Excel thất bại.';
      toast.error(message);
    } finally {
      setExporting(false);
    }
  };

  const columns: ReportTableColumn<BrandCustomerDirectoryItem>[] = useMemo(
    () => [
      {
        key: 'customer',
        label: 'Khách hàng',
        sticky: true,
        render: (row) => (
          <div className="min-w-[190px]">
            <div className="font-semibold text-gray-900 dark:text-white">
              {row.fullName || 'Chưa cập nhật tên'}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span>{row.phone || '—'}</span>
              {row.membershipCardCode && (
                <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                  {row.membershipCardCode}
                </span>
              )}
            </div>
          </div>
        ),
      },
      {
        key: 'tier',
        label: 'Hạng thành viên',
        render: (row) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              {row.currentTierName || 'Chưa xếp hạng'}
            </span>
            {row.isManualTier && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                Thủ công
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'brandTotalSpend',
        label: 'Chi tiêu (bộ lọc)',
        align: 'right',
        render: (row) => (
          <span className="font-semibold text-gray-900 dark:text-white">
            {formatVndCurrency(row.brandTotalSpend)}
          </span>
        ),
      },
      {
        key: 'brandOrderCount',
        label: 'Số đơn',
        align: 'right',
        render: (row) => (
          <span className="font-medium text-gray-800 dark:text-gray-200">
            {row.brandOrderCount.toLocaleString('vi-VN')}
          </span>
        ),
      },
      {
        key: 'lifetimeEligibleSpend',
        label: 'Chi tiêu tích lũy',
        align: 'right',
        render: (row) => (
          <span className="text-gray-700 dark:text-gray-300">
            {formatVndCurrency(row.lifetimeEligibleSpend)}
          </span>
        ),
      },
      {
        key: 'currentPointsBalance',
        label: 'Điểm',
        align: 'right',
        render: (row) => (
          <span className="font-medium text-emerald-700 dark:text-emerald-400">
            {Math.round(row.currentPointsBalance).toLocaleString('vi-VN')}
          </span>
        ),
      },
      {
        key: 'activeVoucherCount',
        label: 'Voucher ví',
        align: 'center',
        render: (row) => (
          <span className="inline-flex min-w-7 justify-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            {row.activeVoucherCount}
          </span>
        ),
      },
      {
        key: 'lastOrderAt',
        label: 'Lần mua gần nhất',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDateTime(row.lastOrderAt)}
          </span>
        ),
      },
      {
        key: 'enrolledAt',
        label: 'Ngày tham gia',
        defaultHidden: true,
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDate(row.enrolledAt)}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Thao tác',
        align: 'right',
        hideable: false,
        render: (row) => (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                router.push(buildCustomerDetailHref(row.customerId, isAdmin, effectiveBrandId));
              }}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Xem 360°
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setVoucherTarget(row);
              }}
              className="rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-600"
            >
              Phát voucher
            </button>
          </div>
        ),
      },
    ],
    [router, isAdmin, effectiveBrandId],
  );

  const selectClass =
    'h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Khách hàng thương hiệu
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Chỉ hiển thị khách có thẻ thành viên và lịch sử giao dịch thuộc thương hiệu hiện tại.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <select
              value={selectedBrandId ?? ''}
              onChange={(e) => handleBrandChange(Number(e.target.value))}
              aria-label="Chọn thương hiệu"
              className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <ExportExcelButton
            onClick={handleExportExcel}
            disabled={exporting || loading || totalCount === 0}
            label={exporting ? 'Đang xuất...' : 'Xuất Excel'}
          />
        </div>
      </div>

      {/* Filter Panel */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Tìm khách hàng
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="SĐT, họ tên, email hoặc mã thẻ..."
              className={selectClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Hạng thành viên
            </label>
            <select
              value={tierId}
              onChange={(e) => {
                setTierId(e.target.value ? Number(e.target.value) : '');
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">Tất cả hạng</option>
              {(filterOptions?.tiers ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tierName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Cửa hàng đã mua
            </label>
            <select
              value={storeId}
              onChange={(e) => {
                setStoreId(e.target.value ? Number(e.target.value) : '');
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">Tất cả cửa hàng</option>
              {(filterOptions?.stores ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Món đã gọi
            </label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value ? Number(e.target.value) : '');
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">Tất cả món</option>
              {(filterOptions?.products ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Khoảng ngày mua hàng
            </label>
            <DatePicker
              key={datePickerKey}
              id="brand-customers-date-range"
              mode="range"
              placeholder="Toàn thời gian"
              onChange={(selectedDates) => {
                if (selectedDates.length === 2) {
                  setFromDate(toIsoDate(selectedDates[0]));
                  setToDate(toIsoDate(selectedDates[1]));
                  setPage(1);
                } else if (selectedDates.length === 0) {
                  setFromDate('');
                  setToDate('');
                  setPage(1);
                }
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Chi tối thiểu
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={minSpend}
                onChange={(e) => setMinSpend(e.target.value)}
                placeholder="VNĐ"
                className={selectClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Chi tối đa
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={maxSpend}
                onChange={(e) => setMaxSpend(e.target.value)}
                placeholder="VNĐ"
                className={selectClass}
              />
            </div>
            {spendRangeInvalid && (
              <p className="col-span-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                Chi tối thiểu không được lớn hơn chi tối đa.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Số đơn tối thiểu
              </label>
              <input
                type="number"
                min={0}
                value={minOrders}
                onChange={(e) => setMinOrders(e.target.value)}
                placeholder="VD: 3"
                className={selectClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Chưa mua lại
              </label>
              <select
                value={inactiveDays}
                onChange={(e) => {
                  setInactiveDays(e.target.value ? Number(e.target.value) : '');
                  setPage(1);
                }}
                className={selectClass}
              >
                <option value="">Tất cả</option>
                <option value={7}>&gt; 7 ngày</option>
                <option value={14}>&gt; 14 ngày</option>
                <option value={30}>&gt; 30 ngày</option>
                <option value={60}>&gt; 60 ngày</option>
                <option value={90}>&gt; 90 ngày</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Sắp xếp theo
            </label>
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as BrandCustomersQueryParams['sortBy']);
                  setPage(1);
                }}
                className={selectClass}
              >
                <option value="lastOrderAt">Lần mua gần nhất</option>
                <option value="brandTotalSpend">Chi tiêu tại Brand</option>
                <option value="brandOrderCount">Số đơn tại Brand</option>
                <option value="lifetimeEligibleSpend">Chi tiêu tích lũy</option>
                <option value="enrolledAt">Ngày tham gia</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
                  setPage(1);
                }}
                className="h-10 shrink-0 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                title="Đổi chiều sắp xếp"
              >
                {sortDir === 'desc' ? '↓ Giảm' : '↑ Tăng'}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={manualOnly}
              onChange={(e) => {
                setManualOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            <span>Chỉ hiển thị khách đang ghim hạng thủ công</span>
          </label>

          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Tìm thấy{' '}
              <strong className="text-gray-900 dark:text-white">
                {totalCount.toLocaleString('vi-VN')}
              </strong>{' '}
              khách hàng
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        </div>
      </div>

      {/* Customer Directory Table */}
      <ReportTable
        tableId="brand-customers-directory"
        columns={columns}
        data={items}
        rowKey={(row) => row.customerId}
        loading={loading}
        emptyTitle="Chưa có khách hàng phù hợp"
        emptyDescription="Thử thay đổi từ khóa hoặc nới lỏng bộ lọc cửa hàng, món ăn, thời gian."
        paginationMode="server"
        showPageSizeSelector
        currentPage={page}
        totalPages={totalPages}
        totalItems={totalCount}
        pageSize={size}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setSize(nextSize);
          setPage(1);
        }}
        itemLabel="khách hàng"
        onRowClick={(row) =>
          router.push(buildCustomerDetailHref(row.customerId, isAdmin, effectiveBrandId))
        }
      />

      <IssueCustomerVoucherModal
        open={voucherTarget !== null}
        onClose={() => setVoucherTarget(null)}
        brandId={effectiveBrandId ?? filterOptions?.brandId ?? 0}
        customer={
          voucherTarget
            ? {
                customerId: voucherTarget.customerId,
                fullName: voucherTarget.fullName,
                phone: voucherTarget.phone,
              }
            : null
        }
        products={filterOptions?.products ?? EMPTY_PRODUCTS}
        onIssued={fetchCustomers}
      />
    </div>
  );
}

export default function BrandCustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900">
          Đang tải danh sách khách hàng...
        </div>
      }
    >
      <BrandCustomersContent />
    </Suspense>
  );
}
