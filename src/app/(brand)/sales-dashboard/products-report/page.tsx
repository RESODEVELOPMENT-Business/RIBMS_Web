'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  getProductsReport,
  ProductSalesGroupItem,
  ProductSalesItem,
  ProductsReportData,
} from '@/services/salesDashboard';
import { BoxCubeIcon, PieChartIcon } from '@/icons';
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

export default function ProductsReportPage() {
  const filters = useDashboardFilters();
  const {
    stores, storesLoading,
    selectedStoreIds, setSelectedStoreIds,
    fromDate, toDate, setDateRange,
    resolveBrandId,
  } = filters;

  const [data, setData] = useState<ProductsReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'top' | 'slow' | 'category'>('top');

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
      const res = await getProductsReport(
        null,
        selectedStoreIds.length === 0 ? brandIdToUse : null,
        fromDate ? `${fromDate}T00:00:00` : undefined,
        toDate ? `${toDate}T23:59:59` : undefined,
        20,
        selectedStoreIds.length > 0 ? selectedStoreIds : null,
      );
      setData(res?.data ?? null);
    } catch (err: any) {
      console.error('Failed to fetch products report:', err);
      toast.error(err.message || 'Không thể tải báo cáo sản phẩm');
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

    // Flatten all child products, sorted/grouped by parent product name.
        // Nhóm không có child (SKU standalone, không GeneralProductId) phải xuất
        // chính group thành 1 dòng, nếu không tổng sheet lệch grandTotalRevenue.
        let stt = 0;
        const grandTotal = data.grandTotalRevenue || 0;
        const parentRows = buildParentRows(data).flatMap((group) => {
          const childRows = group.childProducts.map((child) => ({
            STT: ++stt,
            'Sản phẩm cha': group.parentProductName,
            'Sản phẩm': child.productName,
            Mã: child.productCode,
            Nhóm: child.categoryName,
            'Số lượng': child.quantity,
            'Doanh thu (VND)': child.revenue,
            'Tỷ trọng (%)': child.revenueShare,
          }));

          if (group.childProducts.length > 0) return childRows;

          // Standalone: group chính là sản phẩm bán (childProducts rỗng trên backend)
          return [
            {
              STT: ++stt,
              'Sản phẩm cha': group.parentProductName,
              'Sản phẩm': group.parentProductName,
              Mã: group.parentProductCode,
              Nhóm: group.categoryName,
              'Số lượng': group.quantity,
              'Doanh thu (VND)': group.revenue,
              'Tỷ trọng (%)': grandTotal > 0
                ? Math.round((group.revenue * 10000) / grandTotal) / 100
                : 0,
            },
          ];
        });

    const productRows = (rows: typeof data.topSellingProducts) =>
      rows.map((p, idx) => ({
        STT: idx + 1,
        'Sản phẩm': p.productName,
        Mã: p.productCode,
        Nhóm: p.categoryName,
        'Số lượng': p.quantity,
        'Doanh thu (VND)': p.revenue,
        'Tỷ trọng (%)': p.revenueShare,
      }));

    exportSheetsToExcel('BC3_SanPham', [
      {
        name: 'Tổng quan',
        rows: buildScopeHeaderRows({
          reportName: 'BC#3 Báo cáo sản phẩm',
          storeName,
          fromDate,
          toDate,
          extra: {
            'Tổng doanh thu (VND)': data.grandTotalRevenue.toString(),
            'Tổng số lượng': data.grandTotalQuantity.toString(),
          },
        }),
        columnWidths: [22, 30],
      },
      {
        name: 'Theo sản phẩm cha',
        rows: parentRows,
        columnWidths: [6, 28, 28, 14, 18, 12, 18, 14],
      },
      { name: 'Top bán chạy', rows: productRows(data.topSellingProducts), columnWidths: [6, 32, 14, 18, 12, 18, 14] },
      { name: 'Bán chậm', rows: productRows(data.slowMovingProducts), columnWidths: [6, 32, 14, 18, 12, 18, 14] },
      {
        name: 'Theo nhóm',
        rows: data.categoryRevenues.map((c) => ({
          Nhóm: c.categoryName,
          'Số SKU': c.skuCount,
          'Số lượng': c.quantity,
          'Doanh thu (VND)': c.revenue,
          'Tỷ trọng (%)': c.revenueShare,
        })),
        columnWidths: [22, 12, 12, 18, 14],
      },
    ]);
  };

  return (
    <div className="w-full space-y-6 text-gray-800 dark:text-gray-100">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-600 to-indigo-600 dark:from-brand-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Báo Cáo Sản Phẩm
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            BC#3 — Top SKU bán chạy / chậm và doanh thu theo nhóm sản phẩm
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
        datePickerId="products-report-date-range"
        multiSelect
      />

      {loading ? (
        <div className="space-y-4">
          <div className="h-24 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
          <div className="h-96 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
        </div>
      ) : !data ? (
        <EmptyState />
      ) : (
        <div className="space-y-6">
          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SummaryCard label="Tổng số ly/món bán ra"
                         value={formatNumber(data.grandTotalQuantity)}
                         accent="indigo" />
            <SummaryCard label="Tổng doanh thu sản phẩm"
                         value={formatVND(data.grandTotalRevenue)}
                         accent="emerald" />
            <SummaryCard label="Số nhóm sản phẩm"
                         value={data.categoryRevenues.length.toString()}
                         accent="amber" />
          </div>

          <ParentProductTable rows={buildParentRows(data)} />

          {/* Tabs */}
          <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm p-6">
            <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-gray-100 dark:border-gray-800/80 pb-3">
              <TabButton active={tab === 'top'} onClick={() => setTab('top')}>
                Top bán chạy
              </TabButton>
              <TabButton active={tab === 'slow'} onClick={() => setTab('slow')}>
                Bán chậm
              </TabButton>
              <TabButton active={tab === 'category'} onClick={() => setTab('category')}>
                Theo nhóm sản phẩm
              </TabButton>
            </div>

            {tab === 'top' && (
              <ProductTable rows={data.topSellingProducts} title="Top 20 sản phẩm bán chạy" />
            )}
            {tab === 'slow' && (
              <ProductTable rows={data.slowMovingProducts} title="Top 20 sản phẩm bán chậm nhất" />
            )}
            {tab === 'category' && (
              <CategoryTable rows={data.categoryRevenues} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── helpers ─────────────────────────────────────────────────────────

function ProductTable({ rows, title }: { rows: ProductSalesItem[]; title: string }) {
  const columns = useMemo<ReportTableColumn<ProductSalesItem>[]>(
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
        label: 'SL bán',
        align: 'right',
        cellClassName: 'font-medium text-gray-700 dark:text-gray-200 tabular-nums',
        render: (p) => formatNumber(p.quantity),
      },
      {
        key: 'revenue',
        label: 'Doanh thu',
        align: 'right',
        cellClassName: 'font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums',
        render: (p) => formatVND(p.revenue),
      },
      {
        key: 'revenueShare',
        label: 'Tỷ trọng',
        align: 'right',
        cellClassName: 'text-brand-600 dark:text-brand-400 font-bold tabular-nums',
        render: (p) => `${p.revenueShare.toFixed(2)}%`,
      },
    ],
    [],
  );

  return (
    <ReportTable
      tableId="brand.products-report.top"
      title={title}
      columns={columns}
      data={rows}
      rowKey={(p) => p.productId}
      emptyTitle="Không có dữ liệu sản phẩm trong kỳ."
      emptyDescription=""
    />
  );
}

const ChevronIcon = ({ expanded }: { expanded: boolean }) => (
  <svg
    className={`w-4 h-4 text-gray-400 dark:text-gray-500 transition-transform duration-200 ${
      expanded ? 'rotate-90 text-brand-500 dark:text-brand-400' : ''
    }`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    strokeWidth={2.5}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

const ExpandAllIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    strokeWidth={2}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
  </svg>
);

const CollapseAllIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    strokeWidth={2}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
  </svg>
);

function ParentProductTable({ rows = [] }: { rows?: ProductSalesGroupItem[] }) {
  const [expandedIds, setExpandedIds] = useState<Record<string | number, boolean>>({});

  const toggleRow = (id: string | number) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const allExpanded = rows.length > 0 && rows.every((r) => expandedIds[r.parentProductId]);

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedIds({});
    } else {
      const nextExpanded: Record<string | number, boolean> = {};
      rows.forEach((r) => {
        nextExpanded[r.parentProductId] = true;
      });
      setExpandedIds(nextExpanded);
    }
  };

  const columns = useMemo<ReportTableColumn<ProductSalesGroupItem>[]>(
    () => [
      {
        key: 'parentProductName',
        label: 'Tên sản phẩm',
        align: 'left',
        sticky: true,
        render: (group) => {
          const isExpanded = !!expandedIds[group.parentProductId];
          return (
            <div className="flex items-center gap-2">
              <span className="flex-shrink-0 transition-transform duration-200">
                <ChevronIcon expanded={isExpanded} />
              </span>
              <div>
                <div className="font-semibold text-gray-800 dark:text-gray-100">
                  {group.parentProductName}
                </div>
                {group.parentProductCode && (
                  <div className="text-xs text-gray-400">{group.parentProductCode}</div>
                )}
              </div>
            </div>
          );
        },
      },
      {
        key: 'categoryName',
        label: 'Nhóm',
        align: 'left',
        cellClassName: 'text-gray-600 dark:text-gray-300',
        render: (group) => group.categoryName,
      },
      {
        key: 'quantity',
        label: 'SL',
        align: 'right',
        cellClassName: 'font-medium text-gray-700 dark:text-gray-200 tabular-nums',
        render: (group) => formatNumber(group.quantity),
      },
      {
        key: 'revenue',
        label: 'Doanh thu',
        align: 'right',
        cellClassName: 'font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums',
        render: (group) => formatVND(group.revenue),
      },
      {
        key: 'revenueShare',
        label: 'Tỷ trọng',
        align: 'right',
        cellClassName: 'text-brand-600 dark:text-brand-400 font-bold tabular-nums',
        render: (group) => `${group.revenueShare.toFixed(2)}%`,
      },
    ],
    [expandedIds],
  );

  return (
    <ReportTable
      tableId="brand.products-report.categories"
      title="Gom theo sản phẩm cha"
      subtitle="Hiển thị tổng hợp theo sản phẩm cha và các SKU con đã phát sinh doanh thu."
      toolbarRight={
        <div className="flex items-center gap-3 select-none">
          <button
            type="button"
            onClick={toggleAll}
            className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 border border-gray-200 dark:border-gray-800 hover:border-brand-500 hover:text-brand-600 dark:hover:text-brand-400 text-gray-600 dark:text-gray-400 hover:bg-brand-50/50 dark:hover:bg-brand-950/10 flex items-center gap-1.5 active:scale-95 shadow-sm"
          >
            {allExpanded ? (
              <>
                <CollapseAllIcon className="w-3.5 h-3.5" />
                Thu gọn tất cả
              </>
            ) : (
              <>
                <ExpandAllIcon className="w-3.5 h-3.5" />
                Mở rộng tất cả
              </>
            )}
          </button>
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-400 bg-gray-100 dark:bg-gray-800/60 px-2.5 py-1.5 rounded-lg">
            {rows.length} nhóm
          </div>
        </div>
      }
      columns={columns}
      data={rows}
      rowKey={(group) => group.parentProductId}
      emptyTitle="Không có dữ liệu sản phẩm cha trong kỳ."
      emptyDescription=""
      onRowClick={(group) => toggleRow(group.parentProductId)}
      rowClassName={() =>
        'bg-gray-50/80 dark:bg-gray-800/40 select-none'
      }
      isRowExpanded={(group) => !!expandedIds[group.parentProductId]}
      renderExpandedRow={(group, visibleColumnCount) => (
        <tr className="bg-gray-50/40 dark:bg-gray-800/10">
          <td colSpan={visibleColumnCount} className="p-0">
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {group.childProducts.map((child) => (
                <div
                  key={`${group.parentProductId}-${child.productId}`}
                  className="grid grid-cols-12 items-center gap-2 px-4 py-2.5 hover:bg-gray-50/60 dark:hover:bg-gray-800/20 text-sm"
                >
                  <div className="col-span-5 flex items-start gap-2 pl-5">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-brand-500/70 shrink-0" />
                    <div>
                      <div className="font-medium text-gray-700 dark:text-gray-200">
                        {child.productName}
                      </div>
                      {child.productCode && (
                        <div className="text-xs text-gray-400">{child.productCode}</div>
                      )}
                    </div>
                  </div>
                  <div className="col-span-2 text-gray-600 dark:text-gray-300">
                    {child.categoryName}
                  </div>
                  <div className="col-span-1 text-right font-medium text-gray-700 dark:text-gray-200 tabular-nums">
                    {formatNumber(child.quantity)}
                  </div>
                  <div className="col-span-2 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatVND(child.revenue)}
                  </div>
                  <div className="col-span-2 text-right text-brand-600 dark:text-brand-400 font-bold tabular-nums">
                    {child.revenueShare.toFixed(2)}%
                  </div>
                </div>
              ))}
            </div>
          </td>
        </tr>
      )}
    />
  );
}

function buildParentRows(data: ProductsReportData): ProductSalesGroupItem[] {
  if (data.productsByParent?.length) return data.productsByParent;

  const sourceItems = [...data.topSellingProducts, ...data.slowMovingProducts];
  const uniqueItems = Array.from(new Map(sourceItems.map((item) => [item.productId, item])).values());

  const groups = new Map<string, ProductSalesGroupItem>();

  for (const item of uniqueItems) {
    const parentKey = item.generalProductId ? `gp:${item.generalProductId}` : `name:${inferParentName(item.productName)}`;
    const existing = groups.get(parentKey);
    if (!existing) {
      groups.set(parentKey, {
        parentProductId: item.generalProductId ?? item.productId,
        parentProductName: item.generalProductId ? inferParentName(item.productName) : inferParentName(item.productName),
        parentProductCode: item.productCode,
        categoryName: item.categoryName,
        quantity: item.quantity,
        revenue: item.revenue,
        revenueShare: item.revenueShare,
        childProducts: [item],
      });
      continue;
    }

    existing.quantity += item.quantity;
    existing.revenue += item.revenue;
    existing.revenueShare += item.revenueShare;
    existing.childProducts.push(item);
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      childProducts: group.childProducts.sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

function inferParentName(productName: string) {
  return productName
    .replace(/\s*size\s+[a-z0-9]+$/i, '')
    .replace(/\s*\([^)]+\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function CategoryTable({ rows }: { rows: any[] }) {
  return (
    <div className="space-y-4">
      <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">Doanh thu theo nhóm sản phẩm</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">
          Không có dữ liệu nhóm sản phẩm trong kỳ.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rows.map((c, idx) => {
              const gradients = [
                'from-emerald-500 to-teal-500',
                'from-indigo-500 to-blue-500',
                'from-amber-500 to-orange-500',
                'from-rose-500 to-pink-500',
                'from-purple-500 to-violet-500',
              ];
              const g = gradients[idx % gradients.length];
              return (
                <div key={c.categoryName}
                     className="p-4 rounded-xl bg-gray-50/50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800/60">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="font-bold text-gray-800 dark:text-gray-100">{c.categoryName}</div>
                      <div className="text-xs text-gray-400">
                        {c.skuCount} SKU • {formatNumber(c.quantity)} ly/món
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-800 dark:text-gray-100">
                        {formatVND(c.revenue)}
                      </div>
                      <div className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                        {c.revenueShare.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2 overflow-hidden">
                    <div className={`bg-gradient-to-r ${g} h-full rounded-full transition-all duration-500`}
                         style={{ width: `${c.revenueShare}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, value, accent }: {
  label: string;
  value: string;
  accent: 'emerald' | 'indigo' | 'amber';
}) {
  const accentMap = {
    emerald: 'text-emerald-600 dark:text-emerald-400',
    indigo: 'text-indigo-600 dark:text-indigo-400',
    amber: 'text-amber-600 dark:text-amber-400',
  } as const;
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">{label}</div>
      <div className={`text-2xl font-bold ${accentMap[accent]}`}>{value}</div>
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
      <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300">Không có dữ liệu sản phẩm</h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md">
        Chưa có sản phẩm nào được bán trong khoảng đã chọn.
      </p>
    </div>
  );
}
