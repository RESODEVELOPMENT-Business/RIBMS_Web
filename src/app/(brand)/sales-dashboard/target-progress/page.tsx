'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { SkeletonTable } from '@/components/ui/skeleton-table';
import { useAuthStore } from '@/store/authStore';
import { getStores, type Store } from '@/services/stores';
import {
  SalesTargetProgressResponse,
  getSalesTargetProgress,
} from '@/services/salesTargets';
import {
  ArrowRightIcon,
  BoltIcon,
  BoxCubeIcon,
  CalenderIcon,
  CheckLineIcon,
  CloseLineIcon,
  DollarLineIcon,
  PencilIcon,
  PieChartIcon,
  ShootingStarIcon,
} from '@/icons';

const formatVnd = (value: number) =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(value))} ₫`;

const formatNumber = (value: number) =>
  new Intl.NumberFormat('vi-VN').format(Math.round(value));

const nowVn = new Date();
const vnDateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(nowVn);
const [vnYearStr, vnMonthStr] = vnDateParts.split('-');
const currentYear = Number(vnYearStr) || nowVn.getFullYear();
const currentMonth = Number(vnMonthStr) || nowVn.getMonth() + 1;
const todayStr = vnDateParts;

type DailyFilter = 'all' | 'elapsed' | 'missed';

export default function SalesTargetProgressPage() {
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');
  const [dailyFilter, setDailyFilter] = useState<DailyFilter>('all');

  const [data, setData] = useState<SalesTargetProgressResponse | null>(null);

  const loadStores = useCallback(async () => {
    try {
      const brandId = useAuthStore.getState().user?.brandId;
      const res = await getStores(1, 200, brandId ? Number(brandId) : undefined);
      const raw = res?.data?.items || res?.data;
      setStores(Array.isArray(raw) ? raw : []);
    } catch (err) {
      console.error('Failed to load stores:', err);
    }
  }, []);

  const loadProgress = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getSalesTargetProgress({
        year: selectedYear,
        month: selectedMonth,
        storeId: selectedStoreId ? Number(selectedStoreId) : undefined,
      });
      setData(res?.data ?? null);
    } catch (err) {
      console.error('Failed to load sales target progress:', err);
      toast.error('Không thể tải dữ liệu tiến độ mục tiêu.');
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth, selectedStoreId]);

  useEffect(() => {
    void loadStores();
  }, [loadStores]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const summary = data?.summary;
  const dailyBreakdown = useMemo(() => data?.dailyBreakdown ?? [], [data]);
  const weeklyBreakdown = useMemo(() => data?.weeklyBreakdown ?? [], [data]);

  const filteredDaily = useMemo(() => {
    const elapsed = summary?.elapsedDays ?? 0;
    if (dailyFilter === 'elapsed') {
      return dailyBreakdown.filter((r) => r.dayNumber <= elapsed);
    }
    if (dailyFilter === 'missed') {
      return dailyBreakdown.filter((r) => r.dayNumber <= elapsed && !r.isRevenueAchieved);
    }
    return dailyBreakdown;
  }, [dailyBreakdown, dailyFilter, summary?.elapsedDays]);

  const timeProgressPercent = useMemo(() => {
    if (!summary || summary.daysInMonth <= 0) return 0;
    return Math.round((summary.elapsedDays / summary.daysInMonth) * 100);
  }, [summary]);

  const requiredDailyPace = useMemo(() => {
    if (!summary || summary.remainingRevenue <= 0) return 0;
    const remainingDays = Math.max(1, summary.daysInMonth - summary.elapsedDays);
    return summary.remainingRevenue / remainingDays;
  }, [summary]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-gray-200 pb-5 dark:border-gray-800 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
              Sales Performance &amp; KPI
            </span>
            {summary?.storeName && (
              <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                {summary.storeName}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Tiến độ Mục tiêu Kinh doanh
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Đối soát mức độ hoàn thành doanh thu sau giảm, số lượng bill và AOV theo từng ngày và từng tuần trong tháng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/target-settings"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 transition hover:bg-gray-50 active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            <PencilIcon className="h-4 w-4 text-brand-500" />
            <span>Cài đặt Target tháng</span>
          </Link>
          <button
            type="button"
            onClick={() => void loadProgress()}
            disabled={loading}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 active:scale-[0.98] disabled:opacity-50"
          >
            <BoltIcon className="h-4 w-4" />
            <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end lg:justify-between">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:flex lg:items-end lg:gap-4">
            <div className="min-w-[240px]">
              <label
                htmlFor="tp-store-select"
                className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400"
              >
                Phạm vi cửa hàng
              </label>
              <select
                id="tp-store-select"
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              >
                <option value="">Tất cả cửa hàng (Toàn Brand)</option>
                {stores.map((s) => {
                  const id = s.id || (s as unknown as { storeId?: number }).storeId;
                  const name = s.name || (s as unknown as { storeName?: string }).storeName || `Cửa hàng #${id}`;
                  return (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="tp-month-select"
                className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400"
              >
                Tháng
              </label>
              <select
                id="tp-month-select"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tp-year-select"
                className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400"
              >
                Năm
              </label>
              <select
                id="tp-year-select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {summary && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 dark:text-gray-400">
              <span>
                Thời gian trôi qua:{' '}
                <strong className="font-semibold tabular-nums text-gray-900 dark:text-white">
                  {summary.elapsedDays}/{summary.daysInMonth} ngày ({timeProgressPercent}%)
                </strong>
              </span>
              {requiredDailyPace > 0 && (
                <span className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 dark:border-gray-700 dark:bg-gray-800">
                  Cần chạy TB:{' '}
                  <strong className="font-semibold tabular-nums text-brand-600 dark:text-brand-400">
                    {formatVnd(requiredDailyPace)}/ngày
                  </strong>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-800/60"
            />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Doanh thu sau giảm */}
          <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
                <span>Doanh thu sau giảm</span>
                <DollarLineIcon className="h-4 w-4 text-brand-500" />
              </div>
              <div className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
                {formatVnd(summary.actualRevenue)}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span className="tabular-nums">Mục tiêu: {formatVnd(summary.targetRevenue)}</span>
                <span
                  className={`font-semibold tabular-nums ${
                    summary.revenueCompletionRate >= 100
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-brand-600 dark:text-brand-400'
                  }`}
                >
                  {summary.revenueCompletionRate}%
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    summary.revenueCompletionRate >= 100 ? 'bg-emerald-500' : 'bg-brand-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, summary.revenueCompletionRate))}%` }}
                />
              </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-3 text-xs tabular-nums dark:border-gray-800">
              {summary.remainingRevenue > 0 ? (
                <span className="font-medium text-red-600 dark:text-red-400">
                  Còn thiếu: {formatVnd(summary.remainingRevenue)}
                </span>
              ) : (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Vượt mục tiêu: +{formatVnd(Math.abs(summary.actualRevenue - summary.targetRevenue))}
                </span>
              )}
            </div>
          </div>

          {/* Card 2: Số lượng Bill */}
          <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
                <span>Số lượng bill</span>
                <BoxCubeIcon className="h-4 w-4 text-gray-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
                  {formatNumber(summary.actualOrderCount)}
                </span>
                <span className="text-xs text-gray-500">bill</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span className="tabular-nums">Mục tiêu: {formatNumber(summary.targetOrderCount)} bill</span>
                <span
                  className={`font-semibold tabular-nums ${
                    summary.orderCompletionRate >= 100
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-brand-600 dark:text-brand-400'
                  }`}
                >
                  {summary.orderCompletionRate}%
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    summary.orderCompletionRate >= 100 ? 'bg-emerald-500' : 'bg-brand-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, summary.orderCompletionRate))}%` }}
                />
              </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-3 text-xs tabular-nums dark:border-gray-800">
              {summary.remainingOrders > 0 ? (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  Còn thiếu: {formatNumber(summary.remainingOrders)} bill
                </span>
              ) : (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Vượt mục tiêu: +{formatNumber(Math.abs(summary.actualOrderCount - summary.targetOrderCount))} bill
                </span>
              )}
            </div>
          </div>

          {/* Card 3: AOV */}
          <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
                <span>Giá trị trung bình đơn (AOV)</span>
                <PieChartIcon className="h-4 w-4 text-gray-400" />
              </div>
              <div className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
                {formatVnd(summary.actualAov)}
              </div>
              <div className="mt-1 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                Mục tiêu: {formatVnd(summary.targetAov)}
              </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-3 text-xs tabular-nums dark:border-gray-800">
              {summary.actualAov >= summary.targetAov ? (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Đạt AOV (+{formatVnd(summary.actualAov - summary.targetAov)})
                </span>
              ) : (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  Thấp hơn mục tiêu (-{formatVnd(summary.targetAov - summary.actualAov)})
                </span>
              )}
            </div>
          </div>

          {/* Card 4: Hiệu suất ngày / tuần */}
          <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
                <span>Hiệu suất ngày &amp; tuần</span>
                <ShootingStarIcon className="h-4 w-4 text-brand-500" />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-bold tabular-nums text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckLineIcon className="h-4 w-4" />
                  <span>{summary.achievedDays} đạt</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-sm font-bold tabular-nums text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  <CloseLineIcon className="h-4 w-4" />
                  <span>{summary.missedDays} thiếu</span>
                </span>
              </div>
              <div className="mt-2 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                Đã đối soát {summary.elapsedDays}/{summary.daysInMonth} ngày
              </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-3 text-xs font-medium tabular-nums text-gray-700 dark:border-gray-800 dark:text-gray-300">
              Hoàn thành{' '}
              <span className="font-semibold text-brand-600 dark:text-brand-400">
                {summary.achievedWeeks}/{summary.totalWeeks} tuần
              </span>{' '}
              mục tiêu
            </div>
          </div>
        </div>
      ) : null}

      {/* Tabs & Table Filter Row */}
      <div className="flex flex-col gap-3 border-b border-gray-200 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Chế độ xem chi tiết" className="flex gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
              activeTab === 'daily'
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <CalenderIcon className="h-4 w-4" />
            <span>Theo ngày</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium tabular-nums text-gray-600 dark:bg-gray-800 dark:text-gray-400">
              {dailyBreakdown.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('weekly')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
              activeTab === 'weekly'
                ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <PieChartIcon className="h-4 w-4" />
            <span>Theo tuần</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium tabular-nums text-gray-600 dark:bg-gray-800 dark:text-gray-400">
              {weeklyBreakdown.length}
            </span>
          </button>
        </nav>

        {activeTab === 'daily' && dailyBreakdown.length > 0 && (
          <div className="flex items-center gap-1.5 pb-2 sm:pb-0">
            {(
              [
                { id: 'all', label: 'Cả tháng' },
                { id: 'elapsed', label: 'Đã diễn ra' },
                { id: 'missed', label: 'Ngày thiếu KPI' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDailyFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  dailyFilter === opt.id
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Breakdown Content */}
      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
          <SkeletonTable rows={10} columns={8} />
        </div>
      ) : activeTab === 'daily' ? (
        filteredDaily.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center dark:border-gray-800 dark:bg-gray-900">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">
              {dailyBreakdown.length === 0
                ? `Chưa có dữ liệu mục tiêu cho Tháng ${selectedMonth}/${selectedYear}`
                : 'Không có ngày nào khớp với bộ lọc hiện tại'}
            </p>
            <p className="mt-1 max-w-md text-xs text-gray-500 dark:text-gray-400">
              {dailyBreakdown.length === 0
                ? 'Hãy thiết lập chỉ tiêu doanh thu và số lượng đơn tháng để hệ thống tự chia mục tiêu từng ngày.'
                : 'Thử chuyển về chế độ "Cả tháng" để xem toàn bộ lịch biểu.'}
            </p>
            {dailyBreakdown.length === 0 ? (
              <Link
                href="/target-settings"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600"
              >
                <span>Thiết lập Target ngay</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setDailyFilter('all')}
                className="mt-4 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                Xem cả tháng
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase text-gray-600 dark:border-gray-800 dark:bg-gray-800/60 dark:text-gray-300">
                  <tr>
                    <th className="px-5 py-3.5">Ngày &amp; Thứ</th>
                    <th className="px-5 py-3.5 text-right">Doanh thu sau giảm</th>
                    <th className="px-5 py-3.5 text-right">Target ngày</th>
                    <th className="px-5 py-3.5 text-right">Chênh lệch</th>
                    <th className="px-5 py-3.5 text-center">Trạng thái</th>
                    <th className="px-5 py-3.5 text-right">Số bill (TT / MT)</th>
                    <th className="px-5 py-3.5 text-right">Lệch bill</th>
                    <th className="px-5 py-3.5 text-right">AOV thực tế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 tabular-nums dark:divide-gray-800">
                  {filteredDaily.map((row) => {
                    const isToday = row.dateStr === todayStr;
                    const isPastOrToday = row.dayNumber <= (summary?.elapsedDays || 0);

                    return (
                      <tr
                        key={row.dayNumber}
                        className={`transition-colors ${
                          isToday
                            ? 'bg-brand-50/50 dark:bg-brand-950/20'
                            : row.isWeekend
                            ? 'bg-gray-50/40 dark:bg-gray-800/20'
                            : 'hover:bg-gray-50/70 dark:hover:bg-gray-800/40'
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {row.dayNumber < 10 ? `0${row.dayNumber}` : row.dayNumber}/
                              {selectedMonth < 10 ? `0${selectedMonth}` : selectedMonth}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${
                                row.isWeekend
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                  : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                              }`}
                            >
                              {row.dayOfWeek}
                            </span>
                            {isToday && (
                              <span className="rounded-md bg-brand-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Hôm nay
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-gray-900 dark:text-white">
                          {formatVnd(row.actualRevenue)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-gray-500 dark:text-gray-400">
                          {formatVnd(row.targetRevenue)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold">
                          {row.revenueVariance >= 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              +{formatVnd(row.revenueVariance)}
                            </span>
                          ) : (
                            <span className="text-red-600 dark:text-red-400">
                              -{formatVnd(Math.abs(row.revenueVariance))}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {isPastOrToday ? (
                            row.isRevenueAchieved ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                <CheckLineIcon className="h-3.5 w-3.5" />
                                <span>Đạt</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                                <CloseLineIcon className="h-3.5 w-3.5" />
                                <span>Thiếu {formatVnd(Math.abs(row.revenueVariance))}</span>
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-gray-400">Chưa diễn ra</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {row.actualOrderCount}
                          </span>{' '}
                          <span className="text-xs text-gray-400">/ {row.targetOrderCount}</span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-medium">
                          {row.orderVariance >= 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400">+{row.orderVariance}</span>
                          ) : (
                            <span className="text-red-600 dark:text-red-400">{row.orderVariance}</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right text-gray-700 dark:text-gray-300">
                          {row.actualAov > 0 ? formatVnd(row.actualAov) : 'Chưa có'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {summary && (
                  <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold tabular-nums text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white">
                    <tr>
                      <td className="px-5 py-4">Tổng cộng tháng</td>
                      <td className="px-5 py-4 text-right text-brand-600 dark:text-brand-400">
                        {formatVnd(summary.actualRevenue)}
                      </td>
                      <td className="px-5 py-4 text-right text-gray-600 dark:text-gray-300">
                        {formatVnd(summary.targetRevenue)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {summary.actualRevenue >= summary.targetRevenue ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            +{formatVnd(summary.actualRevenue - summary.targetRevenue)}
                          </span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">
                            -{formatVnd(summary.targetRevenue - summary.actualRevenue)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-white">
                          {summary.achievedDays}/{summary.elapsedDays} ngày đạt
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {formatNumber(summary.actualOrderCount)} / {formatNumber(summary.targetOrderCount)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {summary.actualOrderCount - summary.targetOrderCount >= 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            +{summary.actualOrderCount - summary.targetOrderCount}
                          </span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">
                            {summary.actualOrderCount - summary.targetOrderCount}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">{formatVnd(summary.actualAov)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )
      ) : weeklyBreakdown.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            Chưa có dữ liệu tổng hợp theo tuần cho Tháng {selectedMonth}/{selectedYear}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Hãy kiểm tra cấu hình Target tháng để xem báo cáo theo tuần.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase text-gray-600 dark:border-gray-800 dark:bg-gray-800/60 dark:text-gray-300">
                <tr>
                  <th className="px-6 py-4">Tuần trong tháng</th>
                  <th className="px-6 py-4 text-right">Doanh thu sau giảm</th>
                  <th className="px-6 py-4 text-right">Target tuần</th>
                  <th className="px-6 py-4 text-right">Chênh lệch</th>
                  <th className="px-6 py-4 text-center">Trạng thái tuần</th>
                  <th className="px-6 py-4 text-right">Số bill (TT / MT)</th>
                  <th className="px-6 py-4 text-right">AOV tuần</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 tabular-nums dark:divide-gray-800">
                {weeklyBreakdown.map((row) => (
                  <tr key={row.weekNumber} className="transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                    <td className="px-6 py-4 font-semibold text-gray-900 dark:text-white">
                      {row.weekLabel}
                    </td>
                    <td className="px-6 py-4 text-right font-semibold text-gray-900 dark:text-white">
                      {formatVnd(row.actualRevenue)}
                    </td>
                    <td className="px-6 py-4 text-right text-gray-500 dark:text-gray-400">
                      {formatVnd(row.targetRevenue)}
                    </td>
                    <td className="px-6 py-4 text-right font-semibold">
                      {row.revenueVariance >= 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +{formatVnd(row.revenueVariance)}
                        </span>
                      ) : (
                        <span className="text-red-600 dark:text-red-400">
                          -{formatVnd(Math.abs(row.revenueVariance))}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {row.isRevenueAchieved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <CheckLineIcon className="h-3.5 w-3.5" />
                          <span>Đạt chỉ tiêu</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                          <CloseLineIcon className="h-3.5 w-3.5" />
                          <span>Thiếu {formatVnd(Math.abs(row.revenueVariance))}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {formatNumber(row.actualOrderCount)}
                      </span>{' '}
                      <span className="text-xs text-gray-400">/ {formatNumber(row.targetOrderCount)}</span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-gray-700 dark:text-gray-300">
                      {row.actualAov > 0 ? formatVnd(row.actualAov) : 'Chưa có'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
