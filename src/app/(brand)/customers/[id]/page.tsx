'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import DatePicker from '@/components/form/date-picker';
import { ReportTable, type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';
import ExportExcelButton from '@/app/(brand)/sales-dashboard/components/ExportExcelButton';
import { exportSheetsToExcel } from '@/app/(brand)/sales-dashboard/utils/excelExport';
import {
  buildCustomersListHref,
  formatVnDate,
  formatVnDateTime,
  formatVndCurrency,
  getBrandCustomerDetail,
  getBrandCustomerFilterOptions,
  getBrandCustomerOrders,
  getBrandCustomerTierHistory,
  getBrandCustomerVouchers,
  mapCustomer360ToExcelSheets,
  type BrandCustomerDetail,
  type BrandCustomerFilterOptions,
  type BrandCustomerOrderItem,
  type BrandCustomerProductOption,
  type BrandCustomerProductUsage,
  type BrandCustomerStoreUsage,
  type BrandCustomerTierHistoryItem,
  type BrandCustomerTierOption,
  type BrandCustomerVoucherItem,
} from '@/services/brandCustomers';
import { useAuthStore } from '@/store/authStore';
import { CustomerTierOverrideModal } from '../_components/CustomerTierOverrideModal';
import { IssueCustomerVoucherModal } from '../_components/IssueCustomerVoucherModal';

type DetailTab = 'behavior' | 'orders' | 'vouchers' | 'tier-history';

const EMPTY_TIERS: BrandCustomerTierOption[] = [];
const EMPTY_PRODUCTS: BrandCustomerProductOption[] = [];

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatVoucherReward(v: BrandCustomerVoucherItem): string {
  if (v.rewardType === 1 && v.percentageBasisPoints) {
    const pct = v.percentageBasisPoints / 100;
    return v.maxDiscountAmount
      ? `Giảm ${pct}% (tối đa ${formatVndCurrency(v.maxDiscountAmount)})`
      : `Giảm ${pct}%`;
  }
  if (v.rewardType === 3) {
    const target = v.productName ? ` cho ${v.productName}` : ' sản phẩm';
    if (v.percentageBasisPoints) {
      const pct = v.percentageBasisPoints / 100;
      return `Giảm ${pct}%${target}`;
    }
    if (v.amount) {
      return `Giảm ${formatVndCurrency(v.amount)}${target}`;
    }
    return `Ưu đãi${target}`;
  }
  if (v.rewardType === 4) {
    const qty = v.quantity || 1;
    return v.productName ? `Tặng ${qty} ly ${v.productName}` : `Tặng ${qty} ly miễn phí`;
  }
  return `Giảm ${formatVndCurrency(v.amount ?? 0)}`;
}

function BrandCustomerDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const isAdmin = user?.role === 'Administrator';

  const customerId = Number(params?.id ?? 0);
  const queryBrandId = Number(searchParams.get('brandId') ?? 0);
  const effectiveBrandId = isAdmin
    ? queryBrandId > 0
      ? queryBrandId
      : undefined
    : (user?.brandId ?? undefined);

  const [detail, setDetail] = useState<BrandCustomerDetail | null>(null);
  const [filterOptions, setFilterOptions] = useState<BrandCustomerFilterOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  // Behavior date filter
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePickerKey, setDatePickerKey] = useState(0);

  // Active tab
  const [activeTab, setActiveTab] = useState<DetailTab>('behavior');

  // Orders sub-tab state
  const [orders, setOrders] = useState<BrandCustomerOrderItem[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPages, setOrdersPages] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersSize, setOrdersSize] = useState(20);
  const [orderStoreId, setOrderStoreId] = useState<number | ''>('');
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Vouchers sub-tab state
  const [vouchers, setVouchers] = useState<BrandCustomerVoucherItem[]>([]);
  const [vouchersTotal, setVouchersTotal] = useState(0);
  const [vouchersPages, setVouchersPages] = useState(0);
  const [vouchersPage, setVouchersPage] = useState(1);
  const [vouchersSize, setVouchersSize] = useState(20);
  const [voucherStatus, setVoucherStatus] = useState<string>('all');
  const [vouchersLoading, setVouchersLoading] = useState(false);

  // Tier history sub-tab state
  const [tierHistory, setTierHistory] = useState<BrandCustomerTierHistoryItem[]>([]);
  const [tierHistoryLoading, setTierHistoryLoading] = useState(false);

  // Modals
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);

  // Request sequence guards
  const detailReqIdRef = useRef(0);
  const ordersReqIdRef = useRef(0);
  const vouchersReqIdRef = useRef(0);
  const tierHistoryReqIdRef = useRef(0);

  const detailCustomerId = detail?.customerId ?? null;
  const detailBrandId = detail?.brandId ?? null;
  const backHref = buildCustomersListHref(isAdmin, detailBrandId ?? effectiveBrandId);

  const fetchDetail = useCallback(async () => {
    if (!isHydrated) return;
    if (!customerId || customerId <= 0) {
      setNotFoundError('Mã khách hàng không hợp lệ.');
      setLoading(false);
      return;
    }
    if (isAdmin && !effectiveBrandId) {
      setNotFoundError('Vui lòng chọn thương hiệu từ danh sách khách hàng.');
      setLoading(false);
      return;
    }
    const reqId = ++detailReqIdRef.current;
    setLoading(true);
    setNotFoundError(null);
    try {
      const res = await getBrandCustomerDetail(customerId, {
        brandId: isAdmin ? effectiveBrandId : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      if (reqId !== detailReqIdRef.current) return;
      setDetail(res);
    } catch (err: unknown) {
      if (reqId !== detailReqIdRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Không tìm thấy khách hàng thuộc thương hiệu này.';
      setNotFoundError(message);
      setDetail(null);
    } finally {
      if (reqId === detailReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [isHydrated, customerId, isAdmin, effectiveBrandId, fromDate, toDate]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (!isHydrated) return;
    if (isAdmin && !effectiveBrandId) return;
    let active = true;
    (async () => {
      try {
        const opts = await getBrandCustomerFilterOptions(isAdmin ? effectiveBrandId : undefined);
        if (active) setFilterOptions(opts);
      } catch (err) {
        console.error('Failed to load filter options:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [isHydrated, isAdmin, effectiveBrandId]);

  const fetchOrders = useCallback(async () => {
    if (!detailCustomerId || !detailBrandId) return;
    const reqId = ++ordersReqIdRef.current;
    setOrdersLoading(true);
    try {
      const res = await getBrandCustomerOrders(detailCustomerId, {
        brandId: isAdmin ? detailBrandId : undefined,
        storeId: orderStoreId ? Number(orderStoreId) : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page: ordersPage,
        size: ordersSize,
      });
      if (reqId !== ordersReqIdRef.current) return;
      setOrders(res?.items ?? []);
      setOrdersTotal(res?.totalCount ?? 0);
      setOrdersPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      if (reqId !== ordersReqIdRef.current) return;
      toast.error(err instanceof Error ? err.message : 'Không thể tải lịch sử đơn hàng.');
    } finally {
      if (reqId === ordersReqIdRef.current) {
        setOrdersLoading(false);
      }
    }
  }, [detailCustomerId, detailBrandId, isAdmin, orderStoreId, fromDate, toDate, ordersPage, ordersSize]);

  const fetchVouchers = useCallback(async () => {
    if (!detailCustomerId || !detailBrandId) return;
    const reqId = ++vouchersReqIdRef.current;
    setVouchersLoading(true);
    try {
      const res = await getBrandCustomerVouchers(detailCustomerId, {
        brandId: isAdmin ? detailBrandId : undefined,
        status: voucherStatus,
        page: vouchersPage,
        size: vouchersSize,
      });
      if (reqId !== vouchersReqIdRef.current) return;
      setVouchers(res?.items ?? []);
      setVouchersTotal(res?.totalCount ?? 0);
      setVouchersPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      if (reqId !== vouchersReqIdRef.current) return;
      toast.error(err instanceof Error ? err.message : 'Không thể tải ví voucher.');
    } finally {
      if (reqId === vouchersReqIdRef.current) {
        setVouchersLoading(false);
      }
    }
  }, [detailCustomerId, detailBrandId, isAdmin, voucherStatus, vouchersPage, vouchersSize]);

  const fetchTierHistory = useCallback(async () => {
    if (!detailCustomerId || !detailBrandId) return;
    const reqId = ++tierHistoryReqIdRef.current;
    setTierHistoryLoading(true);
    try {
      const res = await getBrandCustomerTierHistory(
        detailCustomerId,
        isAdmin ? detailBrandId : undefined,
      );
      if (reqId !== tierHistoryReqIdRef.current) return;
      setTierHistory(Array.isArray(res) ? res : []);
    } catch (err: unknown) {
      if (reqId !== tierHistoryReqIdRef.current) return;
      toast.error(err instanceof Error ? err.message : 'Không thể tải lịch sử hạng.');
    } finally {
      if (reqId === tierHistoryReqIdRef.current) {
        setTierHistoryLoading(false);
      }
    }
  }, [detailCustomerId, detailBrandId, isAdmin]);

  useEffect(() => {
    if (activeTab === 'orders') fetchOrders();
    if (activeTab === 'vouchers') fetchVouchers();
    if (activeTab === 'tier-history') fetchTierHistory();
  }, [activeTab, fetchOrders, fetchVouchers, fetchTierHistory]);

  const storeColumns: ReportTableColumn<BrandCustomerStoreUsage>[] = useMemo(
    () => [
      {
        key: 'storeName',
        label: 'Cửa hàng',
        render: (row) => (
          <span className="font-semibold text-gray-900 dark:text-white">{row.storeName}</span>
        ),
      },
      {
        key: 'visitCount',
        label: 'Số lần mua',
        align: 'right',
        render: (row) => (
          <span className="font-semibold text-brand-700 dark:text-brand-300">
            {row.visitCount.toLocaleString('vi-VN')}
          </span>
        ),
      },
      {
        key: 'totalSpend',
        label: 'Tổng chi tiêu',
        align: 'right',
        render: (row) => formatVndCurrency(row.totalSpend),
      },
      {
        key: 'sharePercent',
        label: 'Tỷ trọng',
        align: 'right',
        render: (row) => `${row.sharePercent.toFixed(1)}%`,
      },
      {
        key: 'lastVisitAt',
        label: 'Lần ghé gần nhất',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDateTime(row.lastVisitAt)}
          </span>
        ),
      },
    ],
    [],
  );

  const productColumns: ReportTableColumn<BrandCustomerProductUsage>[] = useMemo(
    () => [
      {
        key: 'productName',
        label: 'Món đã gọi',
        render: (row) => (
          <div>
            <div className="font-semibold text-gray-900 dark:text-white">{row.productName}</div>
            {row.categoryName && (
              <div className="text-xs text-gray-500 dark:text-gray-400">{row.categoryName}</div>
            )}
          </div>
        ),
      },
      {
        key: 'totalQuantity',
        label: 'Số ly / SL',
        align: 'right',
        render: (row) => (
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            {row.totalQuantity.toLocaleString('vi-VN')}
          </span>
        ),
      },
      {
        key: 'orderCount',
        label: 'Số đơn',
        align: 'right',
        render: (row) => row.orderCount.toLocaleString('vi-VN'),
      },
      {
        key: 'totalRevenue',
        label: 'Doanh thu',
        align: 'right',
        render: (row) => formatVndCurrency(row.totalRevenue),
      },
      {
        key: 'lastOrderedAt',
        label: 'Gọi gần nhất',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDateTime(row.lastOrderedAt)}
          </span>
        ),
      },
    ],
    [],
  );

  const orderColumns: ReportTableColumn<BrandCustomerOrderItem>[] = useMemo(
    () => [
      {
        key: 'invoiceId',
        label: 'Mã hóa đơn',
        render: (row) => (
          <span className="font-mono text-xs font-semibold text-gray-900 dark:text-white">
            {row.invoiceId || `#${row.orderId}`}
          </span>
        ),
      },
      { key: 'storeName', label: 'Cửa hàng', render: (row) => row.storeName },
      {
        key: 'checkInDate',
        label: 'Thời gian',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDateTime(row.checkInDate)}
          </span>
        ),
      },
      {
        key: 'orderStatusName',
        label: 'Trạng thái',
        render: (row) => (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              row.orderStatus === 2 || row.orderStatus === 11
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : row.orderStatus === 3 || row.orderStatus === 13 || row.orderStatus === 4 || row.orderStatus === 12
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
            }`}
          >
            {row.orderStatusName}
          </span>
        ),
      },
      { key: 'orderTypeName', label: 'Kênh', render: (row) => row.orderTypeName },
      {
        key: 'itemsSummary',
        label: 'Món đã đặt',
        render: (row) => (
          <span className="text-xs text-gray-700 dark:text-gray-300">
            {row.itemsSummary || '—'}
          </span>
        ),
      },
      {
        key: 'finalAmount',
        label: 'Thanh toán',
        align: 'right',
        render: (row) => (
          <span className="font-semibold text-gray-900 dark:text-white">
            {formatVndCurrency(row.finalAmount)}
          </span>
        ),
      },
    ],
    [],
  );

  const voucherColumns: ReportTableColumn<BrandCustomerVoucherItem>[] = useMemo(
    () => [
      {
        key: 'code',
        label: 'Mã Voucher',
        render: (row) => (
          <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300">
            {row.code}
          </span>
        ),
      },
      {
        key: 'reward',
        label: 'Ưu đãi',
        render: (row) => (
          <div>
            <div className="font-semibold text-gray-900 dark:text-white">
              {formatVoucherReward(row)}
            </div>
            {row.minOrderAmount ? (
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Đơn tối thiểu: {formatVndCurrency(row.minOrderAmount)}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: 'note',
        label: 'Ghi chú / Tiêu đề',
        render: (row) => (
          <span className="text-xs text-gray-700 dark:text-gray-300">{row.note || '—'}</span>
        ),
      },
      {
        key: 'effectiveStatus',
        label: 'Trạng thái',
        render: (row) => {
          const badge =
            row.effectiveStatus === 'available'
              ? { label: 'Khả dụng', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' }
              : row.effectiveStatus === 'scheduled'
                ? { label: 'Chờ hiệu lực', cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300' }
                : row.effectiveStatus === 'used'
                  ? { label: 'Đã dùng', cls: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' }
                  : { label: 'Hết hạn', cls: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' };
          return (
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
              {badge.label}
            </span>
          );
        },
      },
      { key: 'sourceSystem', label: 'Nguồn', render: (row) => row.sourceSystem },
      {
        key: 'issuedAt',
        label: 'Ngày phát',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDateTime(row.issuedAt)}
          </span>
        ),
      },
      {
        key: 'expiresAt',
        label: 'Hạn dùng',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {row.expiresAt ? formatVnDate(row.expiresAt) : 'Không giới hạn'}
          </span>
        ),
      },
    ],
    [],
  );

  const tierHistoryColumns: ReportTableColumn<BrandCustomerTierHistoryItem>[] = useMemo(
    () => [
      {
        key: 'effectiveAtUtc',
        label: 'Thời gian',
        render: (row) => (
          <span className="text-xs text-gray-600 dark:text-gray-400">
            {formatVnDateTime(row.effectiveAtUtc)}
          </span>
        ),
      },
      {
        key: 'transition',
        label: 'Chuyển hạng',
        render: (row) => (
          <span className="font-semibold text-gray-900 dark:text-white">
            {row.fromTierName || '—'} → {row.toTierName || '—'}
          </span>
        ),
      },
      { key: 'sourceLabel', label: 'Nguồn cập nhật', render: (row) => row.sourceLabel },
      {
        key: 'note',
        label: 'Lý do',
        render: (row) => (
          <span className="text-xs text-gray-700 dark:text-gray-300">{row.note || '—'}</span>
        ),
      },
      {
        key: 'actor',
        label: 'Người thao tác',
        render: (row) => (
          <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
            {row.actor || 'Hệ thống'}
          </span>
        ),
      },
    ],
    [],
  );

  const handleExport360 = () => {
    if (!detail) return;
    exportSheetsToExcel(
      `ho-so-khach-hang-${detail.phone || detail.customerId}`,
      mapCustomer360ToExcelSheets(detail),
    );
    toast.success('Đã xuất báo cáo 360° khách hàng ra Excel.');
  };

  if (loading && !detail) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900">
        Đang tải hồ sơ 360° khách hàng...
      </div>
    );
  }

  if (notFoundError || !detail) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900/40 dark:bg-gray-900">
        <p className="text-base font-semibold text-rose-600 dark:text-rose-400">
          {notFoundError || 'Không tìm thấy khách hàng thuộc thương hiệu này.'}
        </p>
        <Link
          href={backHref}
          className="mt-4 inline-flex h-10 items-center rounded-lg bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600"
        >
          ← Quay lại danh sách khách hàng
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Profile Header */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-3 flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
          <div>
            <Link href={backHref} className="hover:text-brand-600">
              Khách hàng thương hiệu
            </Link>{' '}
            / <span className="text-gray-800 dark:text-gray-200">{detail.fullName || `#${detail.customerId}`}</span>
          </div>
          {loading && (
            <span className="text-xs font-medium text-brand-600 dark:text-brand-400">
              Đang cập nhật...
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {detail.fullName || 'Khách hàng chưa cập nhật tên'}
              </h1>
              <span className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                {detail.currentTierName || 'Chưa xếp hạng'}
              </span>
              {detail.isManualTier && (
                <span
                  title={
                    detail.manualTierReason
                      ? `Lý do: ${detail.manualTierReason} (${detail.manualTierUpdatedBy || 'Admin'})`
                      : 'Hạng đang được ghim thủ công'
                  }
                  className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                >
                  Nâng thủ công
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
              <span>SĐT: <strong className="text-gray-900 dark:text-white">{detail.phone || '—'}</strong></span>
              <span>Email: {detail.email || '—'}</span>
              <span>Mã thẻ: <span className="font-mono font-semibold">{detail.membershipCardCode || '—'}</span></span>
              <span>Tham gia: {formatVnDate(detail.enrolledAt)}</span>
            </div>

            {detail.isManualTier && (detail.manualTierReason || detail.manualTierUpdatedBy) && (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                <span className="font-semibold">Ghi chú hạng thủ công:</span>
                <span>{detail.manualTierReason || 'Không có ghi chú'}</span>
                {detail.manualTierUpdatedBy && <span>• Bởi {detail.manualTierUpdatedBy}</span>}
                {detail.manualTierUpdatedAtUtc && (
                  <span>• {formatVnDateTime(detail.manualTierUpdatedAtUtc)}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTierModalOpen(true)}
              className="h-10 rounded-lg border border-brand-500 bg-brand-50 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300"
            >
              Đổi / Nâng hạng
            </button>
            <button
              type="button"
              onClick={() => setVoucherModalOpen(true)}
              className="h-10 rounded-lg bg-brand-500 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-600"
            >
              Phát voucher vào ví
            </button>
            <ExportExcelButton onClick={handleExport360} label="Xuất Excel 360°" />
          </div>
        </div>
      </div>

      {/* 6 Brand-Scoped KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Tổng chi tại Brand', value: formatVndCurrency(detail.totalSpend), accent: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'Tổng số đơn', value: detail.totalOrders.toLocaleString('vi-VN'), accent: 'text-brand-700 dark:text-brand-300' },
          { label: 'Giá trị TB / đơn', value: formatVndCurrency(detail.averageOrderValue), accent: 'text-gray-900 dark:text-white' },
          { label: 'Chi tiêu tích lũy hạng', value: formatVndCurrency(detail.lifetimeEligibleSpend), accent: 'text-indigo-700 dark:text-indigo-300' },
          { label: 'Điểm hiện tại', value: Math.round(detail.currentPointsBalance).toLocaleString('vi-VN'), accent: 'text-amber-700 dark:text-amber-300' },
          { label: 'Voucher khả dụng', value: detail.activeVoucherCount.toLocaleString('vi-VN'), accent: 'text-emerald-700 dark:text-emerald-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900"
          >
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{kpi.label}</p>
            <p className={`mt-1.5 text-xl font-bold ${kpi.accent}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Behavior Period Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'behavior' as const, label: 'Phân tích hành vi (Quán & Món)' },
            { id: 'orders' as const, label: 'Lịch sử đơn hàng' },
            { id: 'vouchers' as const, label: 'Ví Voucher tại Brand' },
            { id: 'tier-history' as const, label: 'Lịch sử hạng thành viên' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-9 rounded-lg px-3.5 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-brand-500 text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === 'behavior' || activeTab === 'orders') && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="w-full sm:w-60">
              <DatePicker
                key={datePickerKey}
                id="brand-customer-detail-date-range"
                mode="range"
                defaultDate={fromDate && toDate ? `${fromDate} to ${toDate}` : undefined}
                placeholder="Lọc khoảng ngày..."
                onChange={(selectedDates) => {
                  if (selectedDates.length === 2) {
                    setFromDate(toIsoDate(selectedDates[0]));
                    setToDate(toIsoDate(selectedDates[1]));
                    setOrdersPage(1);
                  } else if (selectedDates.length === 0) {
                    setFromDate('');
                    setToDate('');
                    setOrdersPage(1);
                  }
                }}
              />
            </div>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  setDatePickerKey((k) => k + 1);
                  setOrdersPage(1);
                }}
                className="h-10 shrink-0 rounded-lg border border-gray-300 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                Toàn thời gian
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'behavior' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <ReportTable
            tableId="brand-customer-360-stores"
            title="Đã sử dụng tại cửa hàng nào"
            subtitle={`${detail.storeBreakdown.length} cửa hàng • ${detail.periodOrders} đơn (${formatVndCurrency(detail.periodSpend)})`}
            columns={storeColumns}
            data={detail.storeBreakdown}
            rowKey={(r) => r.storeId}
            emptyTitle="Chưa có lịch sử ghé cửa hàng"
            emptyDescription="Khách hàng chưa phát sinh đơn hoàn thành trong khoảng thời gian đã chọn."
            paginationMode="client"
            defaultPageSize={10}
          />
          <ReportTable
            tableId="brand-customer-360-products"
            title="Những món đã gọi"
            subtitle={`${detail.productBreakdown.length} món (đã loại topping & dòng hủy)`}
            columns={productColumns}
            data={detail.productBreakdown}
            rowKey={(r) => r.productId}
            emptyTitle="Chưa có lịch sử gọi món"
            emptyDescription="Khách hàng chưa có món hoàn thành trong khoảng thời gian đã chọn."
            paginationMode="client"
            defaultPageSize={10}
          />
        </div>
      )}

      {activeTab === 'orders' && (
        <ReportTable
          tableId="brand-customer-360-orders"
          title="Lịch sử đơn hàng tại thương hiệu"
          toolbarRight={
            <select
              value={orderStoreId}
              onChange={(e) => {
                setOrderStoreId(e.target.value ? Number(e.target.value) : '');
                setOrdersPage(1);
              }}
              className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            >
              <option value="">Tất cả cửa hàng</option>
              {(filterOptions?.stores ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          }
          columns={orderColumns}
          data={orders}
          rowKey={(r) => r.orderId}
          loading={ordersLoading}
          emptyTitle="Chưa có đơn hàng"
          emptyDescription="Khách hàng chưa có đơn hàng nào tại thương hiệu này."
          paginationMode="server"
          showPageSizeSelector
          currentPage={ordersPage}
          totalPages={ordersPages}
          totalItems={ordersTotal}
          pageSize={ordersSize}
          onPageChange={setOrdersPage}
          onPageSizeChange={(next) => {
            setOrdersSize(next);
            setOrdersPage(1);
          }}
          itemLabel="đơn hàng"
        />
      )}

      {activeTab === 'vouchers' && (
        <ReportTable
          tableId="brand-customer-360-vouchers"
          title="Ví Voucher tại thương hiệu"
          toolbarRight={
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: 'Tất cả' },
                { key: 'available', label: 'Khả dụng' },
                { key: 'scheduled', label: 'Chờ hiệu lực' },
                { key: 'used', label: 'Đã dùng' },
                { key: 'expired', label: 'Hết hạn' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => {
                    setVoucherStatus(st.key);
                    setVouchersPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    voucherStatus === st.key
                      ? 'bg-brand-500 text-white'
                      : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          }
          columns={voucherColumns}
          data={vouchers}
          rowKey={(r) => r.id}
          loading={vouchersLoading}
          emptyTitle="Chưa có voucher"
          emptyDescription="Khách hàng chưa có voucher nào trong bộ lọc này."
          paginationMode="server"
          showPageSizeSelector
          currentPage={vouchersPage}
          totalPages={vouchersPages}
          totalItems={vouchersTotal}
          pageSize={vouchersSize}
          onPageChange={setVouchersPage}
          onPageSizeChange={(next) => {
            setVouchersSize(next);
            setVouchersPage(1);
          }}
          itemLabel="voucher"
        />
      )}

      {activeTab === 'tier-history' && (
        <ReportTable
          tableId="brand-customer-360-tier-history"
          title="Lịch sử thay đổi hạng thành viên"
          columns={tierHistoryColumns}
          data={tierHistory}
          rowKey={(r) => r.id}
          loading={tierHistoryLoading}
          emptyTitle="Chưa có lịch sử chuyển hạng"
          emptyDescription="Các lần nâng hạng tự động, nâng thủ công hoặc trả về Auto sẽ hiển thị tại đây."
          paginationMode="client"
          defaultPageSize={20}
        />
      )}

      {/* Modals */}
      <CustomerTierOverrideModal
        open={tierModalOpen}
        onClose={() => setTierModalOpen(false)}
        brandId={isAdmin ? detail.brandId : undefined}
        customerId={detail.customerId}
        customerName={detail.fullName || detail.phone}
        currentTierId={detail.currentTierId}
        currentTierName={detail.currentTierName}
        isManualTier={detail.isManualTier}
        lifetimeEligibleSpend={detail.lifetimeEligibleSpend}
        tiers={filterOptions?.tiers ?? EMPTY_TIERS}
        onUpdated={() => {
          fetchDetail();
          if (activeTab === 'tier-history') fetchTierHistory();
          if (activeTab === 'vouchers') fetchVouchers();
        }}
      />

      <IssueCustomerVoucherModal
        open={voucherModalOpen}
        onClose={() => setVoucherModalOpen(false)}
        brandId={detail.brandId}
        customer={{
          customerId: detail.customerId,
          fullName: detail.fullName,
          phone: detail.phone,
        }}
        products={filterOptions?.products ?? EMPTY_PRODUCTS}
        onIssued={() => {
          fetchDetail();
          if (activeTab === 'vouchers') fetchVouchers();
        }}
      />
    </div>
  );
}

export default function BrandCustomerDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900">
          Đang tải hồ sơ 360° khách hàng...
        </div>
      }
    >
      <BrandCustomerDetailContent />
    </Suspense>
  );
}
