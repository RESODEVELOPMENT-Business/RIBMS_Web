'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getStorePaymentMethods, StorePaymentMethodItem } from '@/services/salesDashboard';
import DashboardFilters from '../components/DashboardFilters';
import ExportExcelButton from '../components/ExportExcelButton';
import { useDashboardFilters } from '../hooks/useDashboardFilters';
import {
  buildScopeHeaderRows,
  exportSheetsToExcel,
} from '../utils/excelExport';
import StorePaymentMethodsTable, {
  buildStorePaymentMethodsPivotAndDetailSheets,
} from '../components/StorePaymentMethodsTable';

export default function StorePaymentMethodsPage() {
  const filters = useDashboardFilters();
  const {
    stores, storesLoading,
    selectedStoreIds, setSelectedStoreIds,
    fromDate, toDate, setDateRange,
    resolveBrandId,
  } = filters;

  const [storePaymentMethods, setStorePaymentMethods] = useState<StorePaymentMethodItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [timeStr, setTimeStr] = useState<string>('');

  useEffect(() => {
    setTimeStr(new Date().toLocaleTimeString('vi-VN'));
  }, []);

  useEffect(() => {
    if (!storesLoading) void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStoreIds, fromDate, toDate, storesLoading]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const brandIdToUse = resolveBrandId();
      if (selectedStoreIds.length === 0 && !brandIdToUse) {
        setStorePaymentMethods([]);
        setLoading(false);
        return;
      }
      const res = await getStorePaymentMethods(
        null,
        brandIdToUse || null,
        fromDate,
        toDate,
        selectedStoreIds.length > 0 ? selectedStoreIds : null,
      );
      setStorePaymentMethods(res?.data ?? []);
    } catch (err: any) {
      console.error('Failed to fetch store payment methods:', err);
      toast.error(err.message || 'Không thể tải dữ liệu doanh thu theo thanh toán');
      setStorePaymentMethods([]);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (storePaymentMethods.length === 0) return;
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

    exportSheetsToExcel('DoanhThu_PhuongThucThanhToan', [
      {
        name: 'Tổng quan',
        rows: buildScopeHeaderRows({
          reportName: 'Doanh thu theo phương thức thanh toán',
          storeName,
          fromDate,
          toDate,
        }),
        columnWidths: [22, 30],
      },
      ...buildStorePaymentMethodsPivotAndDetailSheets(storePaymentMethods),
    ]);
  };

  return (
    <div className="w-full space-y-6 text-gray-800 dark:text-gray-100">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-600 to-indigo-600 dark:from-brand-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Doanh Thu Theo Thanh Toán
          </h1>
          {timeStr && (
            <p className="text-sm text-gray-500 font-medium mt-1">Tính đến {timeStr}</p>
          )}
        </div>
        <ExportExcelButton onClick={handleExport} disabled={loading || storePaymentMethods.length === 0} />
      </div>

      <DashboardFilters
        stores={stores}
        storesLoading={storesLoading}
        selectedStoreIds={selectedStoreIds}
        fromDate={fromDate}
        toDate={toDate}
        onStoreIdsChange={setSelectedStoreIds}
        onDateRangeChange={setDateRange}
        datePickerId="store-payment-methods-date-range"
        multiSelect
      />

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-500 font-semibold animate-pulse">Đang tải dữ liệu...</p>
        </div>
      ) : (
        <StorePaymentMethodsTable data={storePaymentMethods} />
      )}
    </div>
  );
}
