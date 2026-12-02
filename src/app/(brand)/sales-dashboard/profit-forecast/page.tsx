'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  getProfitForecast,
  ProfitForecastData,
  StoreProfitForecastItem,
} from '@/services/salesDashboard';
import { DollarLineIcon, PieChartIcon, BoxCubeIcon } from '@/icons';
import DashboardFilters from '../components/DashboardFilters';
import ExportExcelButton from '../components/ExportExcelButton';
import { useDashboardFilters } from '../hooks/useDashboardFilters';
import {
  buildScopeHeaderRows,
  exportSheetsToExcel,
} from '../utils/excelExport';
import ReportTable, { type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';

type ForecastCostRow = ProfitForecastData['costBreakdown'][number];

const formatVND = (v: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v || 0);
const formatNumber = (v: number) => new Intl.NumberFormat('vi-VN').format(v || 0);

function KpiCard({
  label,
  value,
  hint,
  icon,
  accent = 'brand',
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
  accent?: 'brand' | 'green' | 'red' | 'amber';
}) {
  const accentMap: Record<string, string> = {
    brand: 'text-brand-600 dark:text-brand-400',
    green: 'text-green-600 dark:text-green-400',
    red: 'text-red-600 dark:text-red-400',
    amber: 'text-amber-600 dark:text-amber-400',
  };
  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        {icon}
        <span>{label}</span>
      </div>
      <div className={`mt-2 text-2xl font-extrabold ${accentMap[accent]}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-gray-400 dark:text-gray-500">{hint}</div>}
    </div>
  );
}

export default function ProfitForecastPage() {
  const {
    stores,
    storesLoading,
    selectedStoreIds,
    setSelectedStoreIds,
    fromDate,
    toDate,
    setDateRange,
    resolveBrandId,
  } = useDashboardFilters();

  const [data, setData] = useState<ProfitForecastData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!storesLoading) void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStoreIds, fromDate, toDate, storesLoading]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const brandIdToUse = resolveBrandId();
      if (selectedStoreIds.length === 0 && !brandIdToUse) {
        setData(null);
        setLoading(false);
        return;
      }
      const res = await getProfitForecast(
        null,
        selectedStoreIds.length === 0 ? brandIdToUse : null,
        fromDate ? `${fromDate}T00:00:00` : undefined,
        toDate ? `${toDate}T23:59:59` : undefined,
        selectedStoreIds.length > 0 ? selectedStoreIds : null,
      );
      setData(res?.data ?? null);
    } catch (err: any) {
      console.error('Failed to fetch profit forecast:', err);
      toast.error(err.message || 'Không thể tải báo cáo tình hình lợi nhuận');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!data) return;
    const storeName =
      selectedStoreIds.length > 0
        ? selectedStoreIds
            .map((id) => {
              const s = stores.find((st) => (st.id || st.storeId) === id);
              return s?.name || s?.storeName;
            })
            .filter(Boolean)
            .join(', ')
        : undefined;

    const summaryRows = [
      { 'Chỉ số': 'Doanh thu thuần (tháng đến hiện tại)', 'Giá trị (VND)': data.monthToDateNetSales },
      { 'Chỉ số': 'Số ngày đã qua', 'Giá trị (VND)': data.elapsedDays },
      { 'Chỉ số': 'Sale trung bình / ngày', 'Giá trị (VND)': data.avgSalesPerDay },
      { 'Chỉ số': 'COGS thực tế (tháng đến hiện tại)', 'Giá trị (VND)': data.monthToDateCogs },
      { 'Chỉ số': 'Chi phí vận hành (trừ NVL)', 'Giá trị (VND)': data.monthToDateOperatingCost },
      { 'Chỉ số': 'Lợi nhuận đến hiện tại', 'Giá trị (VND)': data.profitToDate },
      { 'Chỉ số': 'Số ngày trong tháng', 'Giá trị (VND)': data.daysInMonth },
      { 'Chỉ số': 'Doanh số dự kiến (tháng)', 'Giá trị (VND)': data.projectedMonthlySales },
      { 'Chỉ số': 'Doanh số dự kiến (tuần)', 'Giá trị (VND)': data.projectedWeeklySales },
      { 'Chỉ số': `Chi phí NVL dự kiến (${Math.round(data.materialCostRate * 100)}%)`, 'Giá trị (VND)': data.projectedMaterialCost },
      { 'Chỉ số': 'Chi phí vận hành khác dự kiến', 'Giá trị (VND)': data.projectedOperatingCost },
      { 'Chỉ số': 'Tổng chi phí dự kiến (tháng)', 'Giá trị (VND)': data.projectedCostMonthly },
      { 'Chỉ số': 'Lợi nhuận dự kiến (tháng)', 'Giá trị (VND)': data.projectedProfitMonthly },
      { 'Chỉ số': 'Lợi nhuận dự kiến (tuần)', 'Giá trị (VND)': data.projectedProfitWeekly },
    ] as Record<string, any>[];

    const costRows = data.costBreakdown.map((c) => ({
      'Loại chi phí': c.categoryName,
      'Số mục': c.costCount,
      'Thực tế tháng (VND)': c.total,
      'Tỷ trọng (%)': c.sharePercent,
      Marketing: c.isMarketing ? 'X' : '',
    }));

    const storeForecastRows = (data.storeForecasts || []).map((s, idx) => ({
      STT: idx + 1,
      'Cửa hàng': s.storeName,
      'DT Thuần MTD (VND)': s.monthToDateNetSales,
      'Sale TB/ngày (VND)': s.avgSalesPerDay,
      'COGS thực tế (VND)': s.monthToDateCogs,
      'Tỷ lệ COGS (%)': s.cogsRatioPercent,
      'Chi phí vận hành MTD (VND)': s.monthToDateOperatingCost,
      'Lợi nhuận đến hiện tại (VND)': s.profitToDate,
      'Doanh số dự kiến tháng (VND)': s.projectedMonthlySales,
      'Doanh số dự kiến tuần (VND)': s.projectedWeeklySales,
      'Chi phí NVL dự kiến (VND)': s.projectedMaterialCost,
      'Chi phí VH dự kiến (VND)': s.projectedOperatingCost,
      'Tổng chi phí dự kiến tháng (VND)': s.projectedCostMonthly,
      'Lợi nhuận dự kiến tháng (VND)': s.projectedProfitMonthly,
      'Lợi nhuận dự kiến tuần (VND)': s.projectedProfitWeekly,
    }));

    exportSheetsToExcel('BaoCao_TinhHinhLoiNhuan', [
      {
        name: 'Tổng quan',
        rows: buildScopeHeaderRows({
          reportName: 'Báo cáo tình hình lợi nhuận (dự đoán)',
          storeName,
          fromDate,
          toDate,
        }),
      },
      { name: 'Tóm tắt', rows: summaryRows },
      { name: 'Dự báo theo cửa hàng', rows: storeForecastRows },
      { name: 'Chi phí dự kiến', rows: costRows },
    ]);
  };

  const costColumns = useMemo<ReportTableColumn<ForecastCostRow>[]>(
    () => [
      {
        key: 'categoryName',
        label: 'Loại chi phí',
        align: 'left',
        sticky: true,
        render: (c) => (
          <>
            {c.categoryName}
            {c.isMarketing && (
              <span className="ml-2 px-1.5 py-0.5 rounded text-xs bg-pink-100 text-pink-700">
                MKT
              </span>
            )}
          </>
        ),
      },
      {
        key: 'costCount',
        label: 'Số mục',
        align: 'right',
        cellClassName: 'tabular-nums',
        render: (c) => formatNumber(c.costCount),
      },
      {
        key: 'total',
        label: 'Thực tế tháng',
        align: 'right',
        cellClassName: 'tabular-nums',
        render: (c) => formatVND(c.total),
      },
      {
        key: 'sharePercent',
        label: 'Tỷ trọng',
        align: 'right',
        cellClassName: 'tabular-nums',
        render: (c) => `${c.sharePercent}%`,
      },
    ],
    [],
  );

  return (
    <div className="w-full space-y-6 text-gray-800 dark:text-gray-100">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-600 to-indigo-600 dark:from-brand-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Báo Cáo Tình Hình Lợi Nhuận
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Số liệu luôn theo <strong>tháng hiện tại</strong>: lợi nhuận đến hiện tại + dự kiến cuối tháng từ sale trung bình/ngày
          </p>
        </div>
        <ExportExcelButton onClick={handleExport} disabled={loading || !data} />
      </div>

      <DashboardFilters
        stores={stores}
        storesLoading={storesLoading}
        selectedStoreIds={selectedStoreIds}
        fromDate={fromDate}
        toDate={toDate}
        onStoreIdsChange={setSelectedStoreIds}
        onDateRangeChange={setDateRange}
        datePickerId="profit-forecast-date-range"
        multiSelect
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : !data ? (
        <div className="text-center py-16 text-gray-500 dark:text-gray-400">
          Chọn cửa hàng và khoảng thời gian để xem dự đoán lợi nhuận.
        </div>
      ) : (
        <>
          {/* Banner mốc thời gian */}
          <div className="rounded-2xl border border-brand-200 dark:border-brand-800/50 bg-brand-50 dark:bg-brand-950/20 px-5 py-3 text-sm text-brand-700 dark:text-brand-300">
            Kỳ tính: <strong>tháng {new Date(data.asOfDate).getMonth() + 1}/{new Date(data.asOfDate).getFullYear()}</strong>
            {' '}— đã qua <strong>{data.elapsedDays}</strong> / {data.daysInMonth} ngày.
          </div>

          {/* Tình hình đến hiện tại (Tổng quan Thương hiệu) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KpiCard
              label="Sale trung bình / ngày"
              value={formatVND(data.avgSalesPerDay)}
              hint={`Từ ${formatVND(data.monthToDateNetSales)} trong ${data.elapsedDays} ngày`}
              icon={<DollarLineIcon className="w-4 h-4" />}
            />
            <KpiCard
              label="Lợi nhuận đến hiện tại"
              value={formatVND(data.profitToDate)}
              hint={`DT ${formatVND(data.monthToDateNetSales)} − COGS ${formatVND(data.monthToDateCogs)} − CP ${formatVND(data.monthToDateOperatingCost)}`}
              icon={<DollarLineIcon className="w-4 h-4" />}
              accent={data.profitToDate >= 0 ? 'green' : 'red'}
            />
            <KpiCard
              label="COGS thực tế (tháng)"
              value={formatVND(data.monthToDateCogs)}
              hint={`Tỷ lệ COGS/doanh thu ~ ${data.cogsRatioPercent}%`}
              icon={<PieChartIcon className="w-4 h-4" />}
              accent="amber"
            />
          </div>

          {/* Dự kiến cuối tháng (Tổng quan Thương hiệu) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KpiCard
              label="Doanh số dự kiến (tháng)"
              value={formatVND(data.projectedMonthlySales)}
              hint={`× ${data.daysInMonth} ngày • tuần ~ ${formatVND(data.projectedWeeklySales)}`}
              icon={<PieChartIcon className="w-4 h-4" />}
            />
            <KpiCard
              label="Tổng chi phí dự kiến (tháng)"
              value={formatVND(data.projectedCostMonthly)}
              hint={`NVL ${Math.round(data.materialCostRate * 100)}% ${formatVND(data.projectedMaterialCost)} + VH ${formatVND(data.projectedOperatingCost)}`}
              icon={<BoxCubeIcon className="w-4 h-4" />}
              accent="amber"
            />
            <KpiCard
              label="Lợi nhuận dự kiến (tháng)"
              value={formatVND(data.projectedProfitMonthly)}
              hint={`Tuần ~ ${formatVND(data.projectedProfitWeekly)}`}
              accent={data.projectedProfitMonthly >= 0 ? 'green' : 'red'}
            />
          </div>

          {/* Bảng dự đoán lợi nhuận theo từng cửa hàng */}
          {data.storeForecasts && data.storeForecasts.length > 0 && (
            <StoreProfitForecastTable rows={data.storeForecasts} />
          )}

          {/* Ghi chú giả định */}
          <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 text-sm text-gray-600 dark:text-gray-300">
            <strong>Lợi nhuận đến hiện tại</strong> = doanh thu thuần − giá vốn (COGS) thực tế − chi phí vận hành
            (đã loại Nguyên vật liệu để tránh tính trùng với COGS).{' '}
            Phần <strong>dự kiến cuối tháng</strong> giả định chi phí NVL ={' '}
            <span className="font-semibold">{Math.round(data.materialCostRate * 100)}%</span> doanh số dự kiến,
            chi phí vận hành khác được scale theo số ngày lên cả tháng.
          </div>

          {/* Bảng breakdown chi phí */}
          {data.costBreakdown.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
              <h2 className="text-lg font-semibold mb-2">
                Chi phí vận hành tháng này theo danh mục (đã loại NVL)
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Chưa cấu hình chi phí. Vào trang chi tiết cửa hàng để nhập chi phí hàng tháng.
              </p>
            </div>
          ) : (
            <ReportTable
              tableId="brand.profit-forecast.costs"
              title="Chi phí vận hành tháng này theo danh mục (đã loại NVL)"
              columns={costColumns}
              data={data.costBreakdown}
              rowKey={(c) => c.categoryId}
            />
          )}
        </>
      )}
    </div>
  );
}

function StoreProfitForecastTable({ rows }: { rows: StoreProfitForecastItem[] }) {
  const columns = useMemo<ReportTableColumn<StoreProfitForecastItem>[]>(
    () => [
      {
        key: 'index',
        label: '#',
        align: 'center',
        hideable: false,
        headerClassName: 'w-12',
        cellClassName: 'text-gray-500',
        render: (_s, idx) => idx + 1,
      },
      {
        key: 'storeName',
        label: 'Cửa hàng',
        align: 'left',
        sticky: true,
        cellClassName: 'font-semibold text-gray-800 dark:text-gray-100',
        render: (s) => s.storeName,
      },
      {
        key: 'avgSalesPerDay',
        label: 'Sale TB/ngày',
        align: 'right',
        cellClassName: 'text-gray-700 dark:text-gray-300 tabular-nums',
        render: (s) => formatVND(s.avgSalesPerDay),
      },
      {
        key: 'profitToDate',
        label: 'LN Đến HT',
        align: 'right',
        cellClassName: (s) =>
          `font-semibold tabular-nums ${
            s.profitToDate >= 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`,
        render: (s) => formatVND(s.profitToDate),
      },
      {
        key: 'monthToDateCogs',
        label: 'COGS (tháng)',
        align: 'right',
        cellClassName: 'text-amber-600 dark:text-amber-400 tabular-nums',
        render: (s) => (
          <>
            <div>{formatVND(s.monthToDateCogs)}</div>
            <div className="text-[11px] text-gray-400 font-normal">~{s.cogsRatioPercent}%</div>
          </>
        ),
      },
      {
        key: 'projectedMonthlySales',
        label: 'DS Dự Kiến',
        align: 'right',
        cellClassName: 'font-medium text-brand-600 dark:text-brand-400 tabular-nums',
        render: (s) => formatVND(s.projectedMonthlySales),
      },
      {
        key: 'projectedCostMonthly',
        label: 'Tổng CP DK',
        align: 'right',
        cellClassName: 'text-amber-700 dark:text-amber-400 tabular-nums',
        render: (s) => formatVND(s.projectedCostMonthly),
      },
      {
        key: 'projectedProfitMonthly',
        label: 'LN Dự Kiến (Tháng)',
        align: 'right',
        cellClassName: 'font-bold tabular-nums',
        render: (s) => {
          const isProfitPositive = s.projectedProfitMonthly >= 0;
          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                isProfitPositive
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
              }`}
            >
              {formatVND(s.projectedProfitMonthly)}
            </span>
          );
        },
      },
      {
        key: 'projectedProfitWeekly',
        label: 'LN Dự Kiến (Tuần)',
        align: 'right',
        cellClassName: 'font-medium text-gray-600 dark:text-gray-300 tabular-nums',
        render: (s) => formatVND(s.projectedProfitWeekly),
      },
    ],
    [],
  );

  if (!rows || rows.length === 0) {
    return null;
  }

  return (
    <ReportTable
      tableId="brand.profit-forecast.stores"
      title="Dự Đoán Lợi Nhuận Theo Cửa Hàng"
      subtitle="Chi tiết MTD thực tế & dự kiến cuối tháng cho từng cửa hàng trong hệ thống."
      toolbarRight={
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
          {rows.length} cửa hàng
        </span>
      }
      columns={columns}
      data={rows}
      rowKey={(s) => s.storeId}
      rowClassName={(s) =>
        s.projectedProfitMonthly >= 0
          ? 'bg-emerald-50/30 dark:bg-emerald-950/20'
          : 'bg-rose-50/30 dark:bg-rose-950/20'
      }
    />
  );
}
