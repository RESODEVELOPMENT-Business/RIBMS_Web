'use client';

import React, { useMemo } from 'react';
import type { StorePaymentMethodItem } from '@/services/salesDashboard';
import { isMemberPaymentMethod } from './CardSettlementSummaryCard';
import ReportTable, { type ReportTableColumn } from './ReportTable';

interface StorePaymentMethodsTableProps {
  data: StorePaymentMethodItem[];
}

interface UniquePaymentColumn {
  paymentType: number;
  paymentTypeName: string;
  isMember: boolean;
}

const formatNumber = (value?: number | null) =>
  new Intl.NumberFormat('vi-VN').format(value ?? 0);

export function buildStorePaymentMethodsPivotAndDetailSheets(
  storePaymentMethods: StorePaymentMethodItem[],
) {
  const allPaymentTypes = Array.from(
    new Map(
      storePaymentMethods
        .flatMap((s) => s.paymentMethodRevenues)
        .map((p) => [p.paymentType, p.paymentTypeName]),
    ).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));

  const hasAnyUnclassified = storePaymentMethods.some(
    (s) => (s.topUpUnclassifiedAmount ?? 0) > 0,
  );

  const rows = storePaymentMethods.map((s, idx) => {
    const row: Record<string, any> = {
      STT: idx + 1,
      'Cửa hàng': s.storeName,
    };
    for (const [type, name] of allPaymentTypes) {
      const pm = s.paymentMethodRevenues.find((x) => x.paymentType === type);
      row[`${name} (VND)`] = pm?.amount ?? 0;
    }
    row['TM Nạp thẻ (VND)'] = s.topUpCashAmount ?? 0;
    row['CK/Khác Nạp thẻ (VND)'] = s.topUpNonCashAmount ?? 0;
    if (hasAnyUnclassified) {
      row['Nạp thiếu PTTT (VND)'] = s.topUpUnclassifiedAmount ?? 0;
    }
    row['Tổng Nạp thẻ (VND)'] = s.topUpTotalAmount ?? 0;
    row['Tổng TM phải nộp (VND)'] = s.totalCashToRemit ?? 0;
    return row;
  });

  const detailRows = storePaymentMethods.flatMap((s) => {
    const salesRows: Record<string, any>[] = s.paymentMethodRevenues.map((p) => ({
      'Cửa hàng': s.storeName,
      Loại: 'Bán hàng',
      'Phương thức': p.paymentTypeName,
      'Số giao dịch': p.transactionCount,
      'Tổng tiền (VND)': p.amount,
    }));

    const topUpCash = s.topUpCashAmount ?? 0;
    const topUpNonCash = s.topUpNonCashAmount ?? 0;

    if (topUpCash > 0) {
      salesRows.push({
        'Cửa hàng': s.storeName,
        Loại: 'Nạp thẻ thu hộ',
        'Phương thức': 'Tiền mặt',
        'Số giao dịch': '—',
        'Tổng tiền (VND)': topUpCash,
      });
    }
    if (topUpNonCash > 0) {
      salesRows.push({
        'Cửa hàng': s.storeName,
        Loại: 'Nạp thẻ thu hộ',
        'Phương thức': 'CK/Khác',
        'Số giao dịch': '—',
        'Tổng tiền (VND)': topUpNonCash,
      });
    }

    return salesRows;
  });

  return [
    {
      name: 'Pivot',
      rows,
      columnWidths: [
        6,
        30,
        ...allPaymentTypes.map(() => 18),
        18,
        18,
        ...(hasAnyUnclassified ? [18] : []),
        18,
        20,
      ],
    },
    {
      name: 'Chi tiết',
      rows: detailRows,
      columnWidths: [30, 16, 24, 14, 18],
    },
  ];
}

export default function StorePaymentMethodsTable({ data }: StorePaymentMethodsTableProps) {
  const paymentMethods = useMemo<UniquePaymentColumn[]>(() => {
    const uniqueMethods = new Map<number, UniquePaymentColumn>();
    data.forEach((store) => {
      store.paymentMethodRevenues?.forEach((pm) => {
        const existing = uniqueMethods.get(pm.paymentType);
        const memberFlag = isMemberPaymentMethod(pm);
        if (!existing) {
          uniqueMethods.set(pm.paymentType, {
            paymentType: pm.paymentType,
            paymentTypeName: pm.paymentTypeName,
            isMember: memberFlag,
          });
        } else if (memberFlag && !existing.isMember) {
          existing.isMember = true;
        }
      });
    });

    return Array.from(uniqueMethods.values()).sort((a, b) =>
      a.paymentTypeName.localeCompare(b.paymentTypeName),
    );
  }, [data]);

  const totals = useMemo(() => {
    const byPaymentType = new Map<number, number>();
    let topUpCash = 0;
    let topUpNonCash = 0;
    let topUpTotal = 0;
    let totalCashToRemit = 0;

    for (const row of data) {
      for (const pm of row.paymentMethodRevenues ?? []) {
        byPaymentType.set(pm.paymentType, (byPaymentType.get(pm.paymentType) ?? 0) + (pm.amount ?? 0));
      }
      topUpCash += row.topUpCashAmount ?? 0;
      topUpNonCash += row.topUpNonCashAmount ?? 0;
      topUpTotal += row.topUpTotalAmount ?? 0;
      totalCashToRemit += row.totalCashToRemit ?? 0;
    }

    return {
      byPaymentType,
      topUpCash,
      topUpNonCash,
      topUpTotal,
      totalCashToRemit,
    };
  }, [data]);

  const columns = useMemo<ReportTableColumn<StorePaymentMethodItem>[]>(() => {
    const dynamicPaymentCols: ReportTableColumn<StorePaymentMethodItem>[] = paymentMethods.map(
      (payment) => ({
        key: `pm_${payment.paymentType}`,
        label: payment.isMember
          ? `${payment.paymentTypeName} (Cty trả lại CH)`
          : payment.paymentTypeName,
        align: 'right',
        headerRender: () => (
          <div>
            <div>{payment.paymentTypeName}</div>
            {payment.isMember && (
              <div className="text-[11px] font-normal text-emerald-100">(Cty trả lại CH)</div>
            )}
          </div>
        ),
        cellClassName: `tabular-nums whitespace-nowrap ${
          payment.isMember
            ? 'font-semibold text-brand-600 dark:text-brand-400'
            : 'text-gray-600 dark:text-gray-300'
        }`,
        render: (row) => {
          const found = row.paymentMethodRevenues?.find(
            (p) => p.paymentType === payment.paymentType,
          );
          return formatNumber(found?.amount ?? 0);
        },
        footerClassName: `tabular-nums ${
          payment.isMember ? 'text-brand-600 dark:text-brand-400' : ''
        }`,
        footerRender: () => formatNumber(totals.byPaymentType.get(payment.paymentType) ?? 0),
      }),
    );

    return [
      {
        key: 'index',
        label: 'STT',
        align: 'center',
        hideable: false,
        headerClassName: 'w-16',
        cellClassName: 'font-medium text-gray-600 dark:text-gray-400 tabular-nums',
        render: (_row, index) => index + 1,
        footerRender: () => 'Tổng',
      },
      {
        key: 'storeName',
        label: 'Cửa hàng',
        align: 'left',
        sticky: true,
        headerClassName: 'min-w-[200px]',
        cellClassName: 'font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap',
        render: (row) => row.storeName,
        footerRender: () => `Tổng cộng (${data.length} cửa hàng)`,
      },
      ...dynamicPaymentCols,
      {
        key: 'topUpCashAmount',
        label: 'TM Nạp thẻ',
        align: 'right',
        headerClassName: 'bg-[#2f8841]',
        cellClassName: 'text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap',
        render: (row) => formatNumber(row.topUpCashAmount ?? 0),
        footerClassName: 'text-amber-700 dark:text-amber-400 tabular-nums',
        footerRender: () => formatNumber(totals.topUpCash),
      },
      {
        key: 'topUpNonCashAmount',
        label: 'CK/Khác Nạp thẻ',
        align: 'right',
        headerClassName: 'bg-[#2f8841]',
        cellClassName: 'text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap',
        render: (row) => formatNumber(row.topUpNonCashAmount ?? 0),
        footerClassName: 'tabular-nums',
        footerRender: () => formatNumber(totals.topUpNonCash),
      },
      {
        key: 'topUpTotalAmount',
        label: 'Tổng Nạp thẻ',
        align: 'right',
        headerClassName: 'bg-[#2f8841]',
        cellClassName: 'font-semibold text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap',
        render: (row) => formatNumber(row.topUpTotalAmount ?? 0),
        footerClassName: 'text-amber-700 dark:text-amber-400 tabular-nums',
        footerRender: () => formatNumber(totals.topUpTotal),
      },
      {
        key: 'totalCashToRemit',
        label: 'Tổng TM phải nộp',
        align: 'right',
        headerClassName: 'bg-[#236f33]',
        cellClassName:
          'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 tabular-nums whitespace-nowrap',
        render: (row) => formatNumber(row.totalCashToRemit ?? 0),
        footerClassName:
          'text-emerald-700 dark:text-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30 tabular-nums',
        footerRender: () => formatNumber(totals.totalCashToRemit),
      },
    ];
  }, [paymentMethods, totals, data.length]);

  return (
    <ReportTable
      tableId="sales-dashboard.store-payment-methods"
      subtitle="Cột bán hàng tách riêng với thu hộ Nạp thẻ; Tổng TM phải nộp = TM Bán + TM Nạp thẻ"
      columns={columns}
      data={data}
      rowKey={(row, idx) => row.storeId || idx}
      paginationMode="client"
      defaultPageSize={50}
      pageSizeOptions={[10, 50, 100, 500]}
      footerRow={data.length > 0}
      emptyTitle="Không có dữ liệu cửa hàng nào trong khoảng thời gian này."
      emptyDescription=""
    />
  );
}
