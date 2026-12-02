'use client';

import React, { useMemo } from 'react';
import type { TopStoreRevenueItem } from '@/services/salesDashboard';
import ReportTable, { type ReportTableColumn } from './ReportTable';

const numberFormat = new Intl.NumberFormat('en-US');

export interface TopStoreRevenuesTableProps {
  data: TopStoreRevenueItem[];
  tableId?: string;
  title?: React.ReactNode;
  hiddenColumns?: string[];
  onHiddenColumnsChange?: (columns: string[]) => void;
}

export default function TopStoreRevenuesTable({
  data,
  tableId = 'sales-dashboard.top-store-revenues',
  title,
}: TopStoreRevenuesTableProps) {
  const columns = useMemo<ReportTableColumn<TopStoreRevenueItem>[]>(
    () => [
      {
        key: 'index',
        label: 'STT',
        align: 'center',
        hideable: false,
        cellClassName: 'text-gray-500 dark:text-gray-400 tabular-nums',
        render: (_row, index) => index + 1,
      },
      {
        key: 'storeName',
        label: 'Tên cửa hàng',
        align: 'left',
        sticky: true,
        cellClassName: 'font-medium text-gray-800 dark:text-gray-100 whitespace-nowrap',
        render: (row) => row.storeName,
      },
      {
        key: 'totalProducts',
        label: 'Tổng sản phẩm',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.totalProducts ?? 0),
      },
      {
        key: 'salesInvoices',
        label: 'Hóa Đơn Bán Hàng',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.salesInvoices ?? 0),
      },
      {
        key: 'averageBill',
        label: 'Trung Bình Bill',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.averageBill ?? 0),
      },
      {
        key: 'revenueBeforeDiscount',
        label: 'DT trước giảm giá',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.revenueBeforeDiscount ?? 0),
      },
      {
        key: 'discount',
        label: 'Giảm giá',
        align: 'right',
        cellClassName: 'text-red-500 dark:text-red-400 tabular-nums',
        render: (row) => numberFormat.format(row.discount ?? 0),
      },
      {
        key: 'revenueAfterDiscount',
        label: 'Doanh thu sau giảm',
        align: 'right',
        cellClassName: 'font-bold text-gray-900 dark:text-gray-100 tabular-nums',
        render: (row) => numberFormat.format(row.revenueAfterDiscount ?? 0),
      },
      {
        key: 'cardTopUpInvoices',
        label: 'Bill nạp thẻ',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.cardTopUpInvoices ?? 0),
      },
      {
        key: 'cardTopUpRevenue',
        label: 'DT nạp thẻ',
        align: 'right',
        cellClassName: 'text-amber-700 dark:text-amber-400 tabular-nums',
        render: (row) => numberFormat.format(row.cardTopUpRevenue ?? 0),
      },
      {
        key: 'grabInvoices',
        label: 'Số bill Grab',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.grabInvoices ?? 0),
      },
      {
        key: 'grabRevenue',
        label: 'Doanh thu Grab',
        align: 'right',
        cellClassName: 'text-emerald-700 dark:text-emerald-400 tabular-nums',
        render: (row) => numberFormat.format(row.grabRevenue ?? 0),
      },
      {
        key: 'shopeeInvoices',
        label: 'Số bill Shopee',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums',
        render: (row) => numberFormat.format(row.shopeeInvoices ?? 0),
      },
      {
        key: 'shopeeRevenue',
        label: 'Doanh thu Shopee',
        align: 'right',
        cellClassName: 'text-orange-600 dark:text-orange-400 tabular-nums',
        render: (row) => numberFormat.format(row.shopeeRevenue ?? 0),
      },
    ],
    [],
  );

  return (
    <ReportTable
      tableId={tableId}
      title={title}
      columns={columns}
      data={data}
      rowKey={(row, idx) => row.storeId || idx}
      paginationMode="client"
      defaultPageSize={50}
      pageSizeOptions={[10, 50, 100, 500]}
      searchPlaceholder="Tìm tên cửa hàng..."
      searchPredicate={(row, term) =>
        (row.storeName ?? '').toLowerCase().includes(term)
      }
      emptyTitle="Không tìm thấy dữ liệu"
      emptyDescription="Không có cửa hàng nào khớp với bộ lọc hiện tại."
    />
  );
}
