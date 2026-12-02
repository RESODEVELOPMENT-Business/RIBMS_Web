'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  getProfitReport,
  ProfitReportData,
  ProfitBlockData,
  StoreProfitItem,
  CostCategoryBreakdownItem,
  ProductProfitItem,
  CategoryProfitItem,
} from '@/services/salesDashboard';
import {
  DollarLineIcon,
  PieChartIcon,
  AlertIcon,
  BoxCubeIcon,
} from '@/icons';
import DashboardFilters from '../components/DashboardFilters';
import ExportExcelButton from '../components/ExportExcelButton';
import { useDashboardFilters } from '../hooks/useDashboardFilters';
import {
  buildScopeHeaderRows,
  exportSheetsToExcel,
} from '../utils/excelExport';
import ReportTable, { type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';

const formatVND = (v: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v);
const formatNumber = (v: number) => new Intl.NumberFormat('vi-VN').format(v);

export default function ProfitReportPage() {
  const filters = useDashboardFilters();
  const {
    stores, storesLoading,
    selectedStoreIds, setSelectedStoreIds,
    fromDate, toDate, setDateRange,
    resolveBrandId,
  } = filters;

  const [data, setData] = useState<ProfitReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'top' | 'lowest' | 'category'>('top');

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
      const res = await getProfitReport(
        null,
        selectedStoreIds.length === 0 ? brandIdToUse : null,
        fromDate ? `${fromDate}T00:00:00` : undefined,
        toDate ? `${toDate}T23:59:59` : undefined,
        20,
        selectedStoreIds.length > 0 ? selectedStoreIds : null,
      );
      setData(res?.data ?? null);
    } catch (err: any) {
      console.error('Failed to fetch profit report:', err);
      toast.error(err.message || 'Không thể tải báo cáo lợi nhuận');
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

    const dqRows = [
      { 'Chỉ số': 'SKU có doanh thu', 'Giá trị': data.dataQuality.totalProductsWithSales },
      { 'Chỉ số': 'SKU thiếu PriceCogs', 'Giá trị': data.dataQuality.productsMissingCogs },
      { 'Chỉ số': 'Doanh thu của SKU thiếu PriceCogs (VND)', 'Giá trị': data.dataQuality.revenueMissingCogs },
      { 'Chỉ số': '% doanh thu thiếu PriceCogs', 'Giá trị': data.dataQuality.missingCogsRevenueShare },
    ];

    const blockSummaryRows = (b: ProfitBlockData, prefix: string) => [
      { 'Chỉ số': `${prefix} — ${b.revenueLabel}`, 'Giá trị (VND)': b.revenue },
      { 'Chỉ số': `${prefix} — COGS`, 'Giá trị (VND)': b.cogs },
      { 'Chỉ số': `${prefix} — Lợi nhuận gộp`, 'Giá trị (VND)': b.grossProfit },
      { 'Chỉ số': `${prefix} — Gross margin (%)`, 'Giá trị (%)': b.grossMargin },
      { 'Chỉ số': `${prefix} — Tổng chi phí vận hành`, 'Giá trị (VND)': b.operatingCostTotal },
      { 'Chỉ số': `${prefix} — Lợi nhuận ròng`, 'Giá trị (VND)': b.netProfit },
      { 'Chỉ số': `${prefix} — Net margin (%)`, 'Giá trị (%)': b.netMargin },
    ] as Record<string, any>[];

    const blockCostRows = (b: ProfitBlockData) =>
      b.operatingCosts.map((c) => ({
        'Loại chi phí': c.categoryName,
        'Số mục': c.costCount,
        'Tổng (VND)': c.total,
        'Tỷ trọng (%)': c.sharePercent,
        'Marketing': c.isMarketing ? 'X' : '',
      }));

    const blockStoreRows = (b: ProfitBlockData) =>
      b.storeProfits.map((s, idx) => ({
        STT: idx + 1,
        'Cửa hàng': s.storeName,
        [`${b.revenueLabel} (VND)`]: s.revenue,
        'COGS (VND)': s.cogs,
        'Lợi nhuận gộp (VND)': s.grossProfit,
        'Margin (%)': s.grossMargin,
      }));

    const productRows = (rows: ProductProfitItem[]) =>
      rows.map((p, idx) => ({
        STT: idx + 1,
        'Sản phẩm': p.productName,
        'Mã': p.productCode,
        'Nhóm': p.categoryName,
        'Số lượng': p.quantity,
        'Doanh thu (VND)': p.revenue,
        'COGS (VND)': p.cogs,
        'Lợi nhuận (VND)': p.grossProfit,
        'Margin (%)': p.grossMargin,
        'Cảnh báo PriceCogs': p.missingCogs ? 'Thiếu' : '',
      }));

    const categoryRows: Record<string, any>[] = data.categoryProfits.map((c) => ({
      'Nhóm': c.categoryName,
      'Số lượng': c.quantity,
      'Doanh thu (VND)': c.revenue,
      'COGS (VND)': c.cogs,
      'Lợi nhuận (VND)': c.grossProfit,
      'Margin (%)': c.grossMargin,
    }));

    exportSheetsToExcel('BC4_LoiNhuan', [
      {
        name: 'Tổng quan',
        rows: buildScopeHeaderRows({
          reportName: 'BC#4 Báo cáo lợi nhuận',
          storeName,
          fromDate,
          toDate,
        }),
      },
      {
        name: 'Tóm tắt 2 block',
        rows: [
          { 'Chỉ số': 'Doanh thu gộp (TotalAmount)', 'Giá trị (VND)': data.grossSales },
          { 'Chỉ số': 'Tổng giảm giá', 'Giá trị (VND)': data.totalDiscount },
          { 'Chỉ số': 'Doanh thu sau giảm (FinalAmount)', 'Giá trị (VND)': data.netSales },
          ...blockSummaryRows(data.thuan, 'Thuần'),
          ...blockSummaryRows(data.sauGiam, 'Sau giảm'),
        ],
      },
      { name: 'Chi phí VH (Thuần)', rows: blockCostRows(data.thuan) },
      { name: 'Chi phí VH (Sau giảm)', rows: blockCostRows(data.sauGiam) },
      { name: 'Cửa hàng (Thuần)', rows: blockStoreRows(data.thuan) },
      { name: 'Cửa hàng (Sau giảm)', rows: blockStoreRows(data.sauGiam) },
      { name: 'Data quality', rows: dqRows },
      { name: 'Top sinh lời', rows: productRows(data.topProfitableProducts) },
      { name: 'Margin thấp', rows: productRows(data.lowestMarginProducts) },
      { name: 'Theo nhóm', rows: categoryRows },
    ]);
  };

  return (
    <div className="w-full space-y-6 text-gray-800 dark:text-gray-100">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-600 to-indigo-600 dark:from-brand-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Báo Cáo Lợi Nhuận
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            BC#4 — COGS, lợi nhuận gộp/ròng, theo cửa hàng &amp; chi phí vận hành theo loại. Hai block: doanh thu thuần &amp; doanh thu sau giảm.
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
        datePickerId="profit-report-date-range"
        multiSelect
      />

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
            ))}
          </div>
          <div className="h-72 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
        </div>
      ) : !data ? (
        <EmptyState />
      ) : (
        <div className="space-y-8">
          {/* Data quality warning */}
          {data.dataQuality.productsMissingCogs > 0 && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300">
              <AlertIcon className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <strong>Cảnh báo data quality:</strong>{' '}
                {data.dataQuality.productsMissingCogs}/{data.dataQuality.totalProductsWithSales} SKU
                chưa có giá vốn (PriceCogs), tương đương{' '}
                <strong>{data.dataQuality.missingCogsRevenueShare.toFixed(2)}%</strong> doanh thu sau giảm.{' '}
                Lợi nhuận đang bị lệch — nhập đầy đủ PriceCogs để có số chính xác.
              </div>
            </div>
          )}

          {/* Block 1: Doanh thu thuần */}
          <ProfitBlock block={data.thuan} accent="indigo" />

          {/* Block 2: Doanh thu sau giảm */}
          <ProfitBlock block={data.sauGiam} accent="emerald" />

          {/* Tabs product / category (top-level, chung cho cả 2 block) */}
          <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm p-6">
            <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-gray-100 dark:border-gray-800/80 pb-3">
              <TabButton active={tab === 'top'} onClick={() => setTab('top')}>Top sinh lời</TabButton>
              <TabButton active={tab === 'lowest'} onClick={() => setTab('lowest')}>Margin thấp</TabButton>
              <TabButton active={tab === 'category'} onClick={() => setTab('category')}>Theo nhóm</TabButton>
            </div>
            {tab === 'top' && <ProductProfitTable rows={data.topProfitableProducts} title="Top 20 sản phẩm sinh lời" />}
            {tab === 'lowest' && <ProductProfitTable rows={data.lowestMarginProducts} title="Top 20 sản phẩm margin thấp nhất (đã có PriceCogs)" />}
            {tab === 'category' && <CategoryTable rows={data.categoryProfits} />}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfitBlock({ block, accent }: { block: ProfitBlockData; accent: 'indigo' | 'emerald' }) {
  const accentText =
    accent === 'indigo'
      ? 'text-indigo-600 dark:text-indigo-400'
      : 'text-emerald-600 dark:text-emerald-400';
  const accentBar =
    accent === 'indigo'
      ? 'from-indigo-500 to-brand-500'
      : 'from-emerald-500 to-teal-500';

  return (
    <section className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className={`h-8 w-1.5 rounded-full bg-gradient-to-b ${accentBar}`} />
        <div>
          <h2 className={`text-xl font-extrabold ${accentText}`}>{block.revenueLabel}</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            COGS, lợi nhuận gộp/ròng, theo cửa hàng &amp; chi phí vận hành theo loại — tính trên base {block.revenueLabel.toLowerCase()}.
          </p>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={<DollarLineIcon className="w-5 h-5" />}
                 label={block.revenueLabel}
                 value={formatVND(block.revenue)}
                 accent="indigo" />
        <KpiCard icon={<PieChartIcon className="w-5 h-5" />}
                 label="COGS"
                 value={formatVND(block.cogs)}
                 subValue="Σ priceCogs × qty"
                 accent="amber" />
        <KpiCard icon={<DollarLineIcon className="w-5 h-5" />}
                 label="Lợi nhuận gộp"
                 value={formatVND(block.grossProfit)}
                 subValue={`Margin: ${block.grossMargin.toFixed(2)}%`}
                 accent={block.grossProfit >= 0 ? 'emerald' : 'rose'} />
        <KpiCard icon={<DollarLineIcon className="w-5 h-5" />}
                 label="Lợi nhuận ròng"
                 value={formatVND(block.netProfit)}
                 subValue={`Margin: ${block.netMargin.toFixed(2)}% • Chi phí VH: ${formatVND(block.operatingCostTotal)}`}
                 accent={block.netProfit >= 0 ? 'emerald' : 'rose'} />
      </div>

      {/* Operating costs breakdown */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold">Chi phí vận hành theo loại</h3>
          <span className="text-xs text-gray-400">
            Tổng: {formatVND(block.operatingCostTotal)} • {block.operatingCosts.length} danh mục
          </span>
        </div>
        <OperatingCostsTable rows={block.operatingCosts} />
      </div>

      {/* Store profits */}
      <div>
        <h3 className="text-base font-bold mb-3">Lợi nhuận theo cửa hàng</h3>
        <StoreProfitsTable rows={block.storeProfits} revenueLabel={block.revenueLabel} />
      </div>
    </section>
  );
}

function OperatingCostsTable({ rows }: { rows: CostCategoryBreakdownItem[] }) {
  const columns = useMemo<ReportTableColumn<CostCategoryBreakdownItem>[]>(
    () => [
      {
        key: 'categoryName',
        label: 'Loại chi phí',
        align: 'left',
        sticky: true,
        cellClassName: 'font-semibold text-gray-700 dark:text-gray-200',
        render: (c) => c.categoryName,
      },
      {
        key: 'costCount',
        label: 'Số mục',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (c) => c.costCount,
      },
      {
        key: 'total',
        label: 'Tổng chi',
        align: 'right',
        cellClassName: 'text-rose-600 dark:text-rose-400 font-bold tabular-nums',
        render: (c) => formatVND(c.total),
      },
      {
        key: 'sharePercent',
        label: 'Tỷ trọng',
        align: 'right',
        cellClassName: 'text-brand-600 dark:text-brand-400 font-semibold tabular-nums',
        render: (c) => `${c.sharePercent.toFixed(2)}%`,
      },
      {
        key: 'isMarketing',
        label: 'Marketing',
        align: 'center',
        render: (c) =>
          c.isMarketing ? (
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-300">
              MKT
            </span>
          ) : null,
      },
    ],
    [],
  );

  return (
    <ReportTable
      tableId="brand.profit-report.costs"
      columns={columns}
      data={rows}
      rowKey={(c) => c.categoryId}
      emptyTitle="Không có dữ liệu chi phí vận hành."
      emptyDescription=""
    />
  );
}

function StoreProfitsTable({ rows, revenueLabel }: { rows: StoreProfitItem[]; revenueLabel: string }) {
  const columns = useMemo<ReportTableColumn<StoreProfitItem>[]>(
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
        cellClassName: 'font-semibold text-gray-700 dark:text-gray-200',
        render: (s) => s.storeName,
      },
      {
        key: 'revenue',
        label: revenueLabel,
        align: 'right',
        cellClassName: 'tabular-nums',
        render: (s) => formatVND(s.revenue),
      },
      {
        key: 'cogs',
        label: 'COGS',
        align: 'right',
        cellClassName: 'text-amber-600 tabular-nums',
        render: (s) => formatVND(s.cogs),
      },
      {
        key: 'grossProfit',
        label: 'Lợi nhuận',
        align: 'right',
        cellClassName: (s) =>
          `font-bold tabular-nums ${
            s.grossProfit >= 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`,
        render: (s) => formatVND(s.grossProfit),
      },
      {
        key: 'grossMargin',
        label: 'Margin',
        align: 'right',
        cellClassName: 'font-bold tabular-nums',
        render: (s) => {
          const isHighMargin = s.grossMargin >= 70;
          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                isHighMargin
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
              }`}
            >
              {s.grossMargin.toFixed(2)}%
            </span>
          );
        },
      },
    ],
    [revenueLabel],
  );

  return (
    <ReportTable
      tableId="brand.profit-report.stores"
      columns={columns}
      data={rows}
      rowKey={(s) => s.storeId}
      rowClassName={(s) =>
        s.grossMargin >= 70
          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
          : 'bg-rose-50/40 dark:bg-rose-950/20'
      }
      emptyTitle="Không có dữ liệu theo cửa hàng."
      emptyDescription=""
    />
  );
}

function ProductProfitTable({ rows, title }: { rows: ProductProfitItem[]; title: string }) {
  const columns = useMemo<ReportTableColumn<ProductProfitItem>[]>(
    () => [
      {
        key: 'index',
        label: '#',
        align: 'center',
        hideable: false,
        headerClassName: 'w-12',
        cellClassName: 'text-gray-500',
        render: (_p, idx) => idx + 1,
      },
      {
        key: 'productName',
        label: 'Sản phẩm',
        align: 'left',
        sticky: true,
        render: (p) => (
          <>
            <div className="font-semibold text-gray-800 dark:text-gray-100">{p.productName}</div>
            {p.productCode && <div className="text-xs text-gray-400">{p.productCode}</div>}
          </>
        ),
      },
      {
        key: 'categoryName',
        label: 'Nhóm',
        align: 'left',
        cellClassName: 'text-gray-600 dark:text-gray-300',
        render: (p) => p.categoryName,
      },
      {
        key: 'quantity',
        label: 'SL',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (p) => formatNumber(p.quantity),
      },
      {
        key: 'revenue',
        label: 'Doanh thu',
        align: 'right',
        cellClassName: 'tabular-nums',
        render: (p) => formatVND(p.revenue),
      },
      {
        key: 'cogs',
        label: 'COGS',
        align: 'right',
        cellClassName: 'text-amber-600 tabular-nums',
        render: (p) => formatVND(p.cogs),
      },
      {
        key: 'grossProfit',
        label: 'Lợi nhuận',
        align: 'right',
        cellClassName: (p) =>
          `font-bold tabular-nums ${
            p.grossProfit >= 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`,
        render: (p) => formatVND(p.grossProfit),
      },
      {
        key: 'grossMargin',
        label: 'Margin',
        align: 'right',
        cellClassName: 'font-bold tabular-nums',
        render: (p) => {
          if (p.missingCogs) return <span className="text-gray-400">—</span>;
          const isHighMargin = p.grossMargin >= 70;
          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                isHighMargin
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
              }`}
            >
              {p.grossMargin.toFixed(2)}%
            </span>
          );
        },
      },
    ],
    [],
  );

  return (
    <ReportTable
      tableId="brand.profit-report.products"
      title={title}
      columns={columns}
      data={rows}
      rowKey={(p) => p.productId}
      rowClassName={(p) =>
        p.missingCogs
          ? ''
          : p.grossMargin >= 70
          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
          : 'bg-rose-50/40 dark:bg-rose-950/20'
      }
      emptyTitle="Không có dữ liệu."
      emptyDescription=""
    />
  );
}

function CategoryTable({ rows }: { rows: CategoryProfitItem[] }) {
  const columns = useMemo<ReportTableColumn<CategoryProfitItem>[]>(
    () => [
      {
        key: 'categoryName',
        label: 'Nhóm',
        align: 'left',
        sticky: true,
        cellClassName: 'font-semibold text-gray-700 dark:text-gray-200',
        render: (c) => c.categoryName,
      },
      {
        key: 'quantity',
        label: 'SL',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (c) => formatNumber(c.quantity),
      },
      {
        key: 'revenue',
        label: 'Doanh thu',
        align: 'right',
        cellClassName: 'tabular-nums',
        render: (c) => formatVND(c.revenue),
      },
      {
        key: 'cogs',
        label: 'COGS',
        align: 'right',
        cellClassName: 'text-amber-600 tabular-nums',
        render: (c) => formatVND(c.cogs),
      },
      {
        key: 'grossProfit',
        label: 'Lợi nhuận',
        align: 'right',
        cellClassName: (c) =>
          `font-bold tabular-nums ${
            c.grossProfit >= 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`,
        render: (c) => formatVND(c.grossProfit),
      },
      {
        key: 'grossMargin',
        label: 'Margin',
        align: 'right',
        cellClassName: 'font-bold tabular-nums',
        render: (c) => {
          const isHighMargin = c.grossMargin >= 70;
          return (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                isHighMargin
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
              }`}
            >
              {c.grossMargin.toFixed(2)}%
            </span>
          );
        },
      },
    ],
    [],
  );

  return (
    <ReportTable
      tableId="brand.profit-report.categories"
      columns={columns}
      data={rows}
      rowKey={(c) => c.categoryName}
      rowClassName={(c) =>
        c.grossMargin >= 70
          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
          : 'bg-rose-50/40 dark:bg-rose-950/20'
      }
      emptyTitle="Không có dữ liệu."
      emptyDescription=""
    />
  );
}

function KpiCard({ icon, label, value, subValue, accent }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subValue?: string;
  accent: 'emerald' | 'indigo' | 'amber' | 'rose';
}) {
  const accentMap = {
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400',
  } as const;
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">{label}</span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${accentMap[accent]}`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white">{value}</div>
      {subValue && <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">{subValue}</div>}
    </div>
  );
}

function TabButton({ active, onClick, children }: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
        active
          ? 'bg-brand-500 text-white shadow-md'
          : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm text-center">
      <div className="w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center text-gray-400 dark:text-gray-500 mb-4">
        <BoxCubeIcon className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300">Không có dữ liệu lợi nhuận</h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md">
        Chưa có giao dịch trong khoảng đã chọn để tính lợi nhuận.
      </p>
    </div>
  );
}