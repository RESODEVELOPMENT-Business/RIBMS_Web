'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getDailyOperationsReport, DailyOperationsReportData } from '@/services/salesDashboard';
import { DollarLineIcon, PieChartIcon, BoxCubeIcon } from '@/icons';
import StoreDateFilter from '../components/StoreDateFilter';
import ExportExcelButton from '../components/ExportExcelButton';
import { useStoreDashboardFilters } from '../hooks/useStoreDashboardFilters';
import { buildScopeHeaderRows, exportSheetsToExcel } from '../utils/excelExport';
import { ReportTable, ReportTableColumn } from '@/components/sales-dashboard/ReportTable';

const formatVND = (v: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v || 0);
const formatNumber = (v: number) => new Intl.NumberFormat('vi-VN').format(v || 0);
const formatCell = (v: number) => (v ? new Intl.NumberFormat('vi-VN').format(Math.round(v)) : '');
const formatDate = (iso: string) => {
  const d = new Date(iso);
  const dd = `${d.getDate()}`.padStart(2, '0');
  const mm = `${d.getMonth() + 1}`.padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
};

function KpiCard({ label, value, hint, icon, accent = 'brand' }: {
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

export default function StoreDailyOperationsPage() {
  const { storeId, fromDate, toDate, setDateRange } = useStoreDashboardFilters();
  const [data, setData] = useState<DailyOperationsReportData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (storeId) void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, fromDate, toDate]);

  const fetchData = async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await getDailyOperationsReport(
        storeId,
        null,
        fromDate ? `${fromDate}T00:00:00` : undefined,
        toDate ? `${toDate}T23:59:59` : undefined,
      );
      setData(res?.data ?? null);
    } catch (err: any) {
      toast.error(err.message || 'Không thể tải báo cáo vận hành theo ngày');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!data) return;
    const summaryRows = [
      { 'Chỉ số': 'Doanh thu gộp', 'Giá trị (VND)': data.grossSales },
      { 'Chỉ số': 'Tổng giảm giá', 'Giá trị (VND)': data.totalDiscount },
      { 'Chỉ số': 'Tổng DT sau giảm giá', 'Giá trị (VND)': data.netSales },
      { 'Chỉ số': 'Tổng số bill (TC)', 'Giá trị': data.totalBills },
      { 'Chỉ số': 'Trung bình / bill (TA)', 'Giá trị (VND)': data.averageBill },
      { 'Chỉ số': 'Lợi nhuận đến hiện tại (tháng)', 'Giá trị (VND)': data.profitToDate },
      { 'Chỉ số': 'Lợi nhuận dự kiến trong tháng', 'Giá trị (VND)': data.projectedMonthlyProfit },
    ] as Record<string, any>[];

    const dailyRows = data.rows.map((r) => {
      const base: Record<string, any> = {
        Thứ: r.dayLabel,
        Ngày: formatDate(r.date),
        '6h-10h': r.slot6To10,
        '10h-14h': r.slot10To14,
        '14h-18h': r.slot14To18,
        '18h-22h': r.slot18To22,
      };
      data.paymentTypes.forEach((pt, i) => { base[pt.name] = r.paymentAmounts[i] ?? 0; });
      base['Giảm giá'] = r.discount;
      base['Tổng DT sau giảm giá'] = r.netSales;
      base['TC'] = r.billCount;
      base['TA'] = r.averageBill;
      return base;
    });

    exportSheetsToExcel('VanHanhTheoNgay_CuaHang', [
      {
        name: 'Tổng quan',
        rows: buildScopeHeaderRows({ reportName: 'Báo cáo vận hành theo ngày (Cửa hàng)', fromDate, toDate }),
      },
      { name: 'Tóm tắt', rows: summaryRows },
      { name: 'Theo ngày', rows: dailyRows },
    ]);
  };

  const cellCls = 'text-right tabular-nums whitespace-nowrap';

  return (
    <div className="w-full space-y-6 text-gray-800 dark:text-gray-100">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-600 to-indigo-600 dark:from-brand-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Vận Hành Theo Ngày
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Doanh thu theo khung giờ &amp; phương thức thanh toán, số bill (TC) và trung bình/bill (TA) mỗi ngày
          </p>
        </div>
        <ExportExcelButton onClick={handleExport} disabled={loading || !data} />
      </div>

      <StoreDateFilter
        fromDate={fromDate}
        toDate={toDate}
        onDateRangeChange={setDateRange}
        datePickerId="store-daily-operations-date-range"
      />

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
            ))}
          </div>
          <div className="h-96 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-2xl" />
        </div>
      ) : !data ? (
        <div className="text-center py-16 text-gray-500 dark:text-gray-400">
          Chọn khoảng thời gian để xem báo cáo vận hành.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Doanh thu gộp" value={formatVND(data.grossSales)} hint={`Sau giảm giá: ${formatVND(data.netSales)}`} icon={<DollarLineIcon className="w-4 h-4" />} />
            <KpiCard label="Lợi nhuận đến hiện tại" value={formatVND(data.profitToDate)} hint="Theo tháng hiện tại" icon={<DollarLineIcon className="w-4 h-4" />} accent={data.profitToDate >= 0 ? 'green' : 'red'} />
            <KpiCard label="Lợi nhuận dự kiến trong tháng" value={formatVND(data.projectedMonthlyProfit)} hint="Dự kiến cuối tháng" icon={<PieChartIcon className="w-4 h-4" />} accent={data.projectedMonthlyProfit >= 0 ? 'green' : 'red'} />
            <KpiCard label="Tổng bill (TC)" value={formatNumber(data.totalBills)} hint={`TB/bill (TA): ${formatVND(data.averageBill)}`} icon={<BoxCubeIcon className="w-4 h-4" />} accent="amber" />
          </div>

          <div className="space-y-3">
            <ReportTable
              tableId="store.daily-operations"
              data={data.rows}
              rowKey={(r) => r.date}
              topSummaryRow
              columns={[
                {
                  key: 'dayLabel',
                  label: 'Thứ',
                  topSummaryRender: () => <span className="font-bold">Tổng kỳ</span>,
                  cellClassName: (r) =>
                    `font-semibold ${
                      r.dayOfWeek === 6 || r.dayOfWeek === 7
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-gray-700 dark:text-gray-200'
                    }`,
                  render: (r) => r.dayLabel,
                },
                {
                  key: 'date',
                  label: 'Ngày',
                  cellClassName: 'whitespace-nowrap text-gray-600 dark:text-gray-300',
                  topSummaryRender: () => null,
                  render: (r) => formatDate(r.date),
                },
                {
                  key: 'slot6To10',
                  label: '6h-10h',
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatCell(data.slot6To10),
                  render: (r) => formatCell(r.slot6To10),
                },
                {
                  key: 'slot10To14',
                  label: '10h-14h',
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatCell(data.slot10To14),
                  render: (r) => formatCell(r.slot10To14),
                },
                {
                  key: 'slot14To18',
                  label: '14h-18h',
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatCell(data.slot14To18),
                  render: (r) => formatCell(r.slot14To18),
                },
                {
                  key: 'slot18To22',
                  label: '18h-22h',
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatCell(data.slot18To22),
                  render: (r) => formatCell(r.slot18To22),
                },
                ...data.paymentTypes.map((pt, i): ReportTableColumn<DailyOperationsReportData['rows'][number]> => ({
                  key: `pt_${pt.paymentTypeId}`,
                  label: pt.name,
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatCell(pt.total),
                  render: (r) => formatCell(r.paymentAmounts[i] ?? 0),
                })),
                {
                  key: 'discount',
                  label: 'Giảm giá',
                  align: 'right',
                  cellClassName: `${cellCls} text-rose-600 dark:text-rose-400`,
                  topSummaryRender: () => formatCell(data.totalDiscount),
                  render: (r) => formatCell(r.discount),
                },
                {
                  key: 'netSales',
                  label: 'Tổng DT',
                  align: 'right',
                  cellClassName: `${cellCls} font-bold`,
                  topSummaryRender: () => <span className="font-extrabold">{formatCell(data.netSales)}</span>,
                  render: (r) => formatCell(r.netSales),
                },
                {
                  key: 'billCount',
                  label: 'TC',
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatNumber(data.totalBills),
                  render: (r) => r.billCount || '',
                },
                {
                  key: 'averageBill',
                  label: 'TA',
                  align: 'right',
                  cellClassName: cellCls,
                  topSummaryRender: () => formatCell(data.averageBill),
                  render: (r) => formatCell(r.averageBill),
                },
              ] satisfies ReportTableColumn<DailyOperationsReportData['rows'][number]>[]}
            />
            <p className="text-xs text-gray-400 px-1">
              Cột khung giờ tính doanh thu thuần theo giờ tạo đơn. Cột thanh toán = tổng tiền theo từng phương thức.
              2 chỉ số lợi nhuận tính theo tháng hiện tại.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
