'use client';

import React, { useMemo, useState } from 'react';
import { MaterialConsumptionItem } from '@/types/materialReport';
import { ChevronDownIcon } from '@/icons';
import ReportTable, { type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';

interface MaterialViewTableProps {
  items: MaterialConsumptionItem[];
}

export default function MaterialViewTable({ items }: MaterialViewTableProps) {
  const [expandedItemIds, setExpandedItemIds] = useState<Set<number>>(new Set());

  const toggleExpand = (itemId: number) => {
    setExpandedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedItemIds(new Set(items.map((x) => x.itemId)));
  };

  const collapseAll = () => {
    setExpandedItemIds(new Set());
  };

  const columns = useMemo<ReportTableColumn<MaterialConsumptionItem>[]>(
    () => [
      {
        key: 'expand',
        label: 'Chi tiết',
        align: 'center',
        hideable: false,
        headerRender: () => null,
        headerClassName: 'w-10',
        cellClassName: 'text-gray-400',
        render: (item) => {
          const isExpanded = expandedItemIds.has(item.itemId);
          return (
            <ChevronDownIcon
              className={`w-3.5 h-3.5 mx-auto transition-transform duration-200 ${
                isExpanded ? '' : '-rotate-90'
              }`}
            />
          );
        },
      },
      {
        key: 'itemCode',
        label: 'Mã VT',
        align: 'left',
        cellClassName: 'font-mono font-medium text-gray-600 dark:text-gray-300',
        render: (item) => item.itemCode || '—',
      },
      {
        key: 'itemName',
        label: 'Tên vật tư',
        align: 'left',
        sticky: true,
        cellClassName: 'font-semibold text-gray-900 dark:text-white',
        render: (item) => item.itemName,
      },
      {
        key: 'unit',
        label: 'ĐVT',
        align: 'center',
        render: (item) => {
          const primaryUnit = item.unit || 'ĐV';
          const subUnit = item.unit2 || '';
          return (
            <>
              <span className="inline-block px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium text-[11px]">
                {primaryUnit}
              </span>
              {subUnit && item.unitRate > 1 && (
                <span className="block text-[10px] text-gray-400 mt-0.5">
                  1 = {item.unitRate} {subUnit}
                </span>
              )}
            </>
          );
        },
      },
      {
        key: 'totalInward',
        label: 'Đã nhập',
        align: 'right',
        cellClassName: 'font-medium text-gray-900 dark:text-white tabular-nums',
        render: (item) => {
          const primaryUnit = item.unit || 'ĐV';
          return item.totalInward > 0 ? (
            <span>
              {item.totalInward.toLocaleString('vi-VN')} {primaryUnit}
            </span>
          ) : (
            <span className="text-gray-400">0</span>
          );
        },
      },
      {
        key: 'totalConsumedPackage',
        label: 'Tiêu hao',
        align: 'right',
        cellClassName: 'font-semibold text-brand-600 dark:text-brand-400 tabular-nums',
        render: (item) => {
          const primaryUnit = item.unit || 'ĐV';
          const subUnit = item.unit2 || '';
          return (
            <>
              <div>
                {item.totalConsumedPackage.toLocaleString('vi-VN', {
                  maximumFractionDigits: 2,
                })}{' '}
                {primaryUnit}
              </div>
              {subUnit && item.unitRate > 1 && (
                <div className="text-[11px] font-normal text-gray-400">
                  ({item.totalConsumedBase.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}{' '}
                  {subUnit})
                </div>
              )}
            </>
          );
        },
      },
      {
        key: 'variance',
        label: 'Chênh lệch',
        align: 'right',
        cellClassName: 'font-medium tabular-nums',
        render: (item) => {
          const primaryUnit = item.unit || 'ĐV';
          const hasInward = item.totalInward > 0;
          const isOverConsumed = hasInward && item.totalConsumedPackage > item.totalInward;
          if (!hasInward) return <span className="text-gray-400">—</span>;
          return (
            <span
              className={
                isOverConsumed
                  ? 'text-red-500 dark:text-red-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }
            >
              {item.variance > 0 ? '+' : ''}
              {item.variance.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} {primaryUnit}
            </span>
          );
        },
      },
      {
        key: 'varianceRate',
        label: '% Hao hụt',
        align: 'right',
        cellClassName: 'font-medium tabular-nums',
        render: (item) => {
          const hasInward = item.totalInward > 0;
          const isOverConsumed = hasInward && item.totalConsumedPackage > item.totalInward;
          if (!hasInward) return <span className="text-gray-400">—</span>;
          return (
            <span
              className={`inline-block px-2 py-0.5 rounded text-[11px] ${
                isOverConsumed
                  ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                  : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
              }`}
            >
              {item.varianceRate > 0 ? '+' : ''}
              {item.varianceRate.toFixed(1)}%
            </span>
          );
        },
      },
    ],
    [expandedItemIds],
  );

  return (
    <ReportTable
      tableId="brand.material-consumption.materials"
      columns={columns}
      data={items ?? []}
      rowKey={(item) => item.itemId}
      toolbarLeft={
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span>Tổng cộng: {items?.length ?? 0} vật tư</span>
          <span>•</span>
          <button
            type="button"
            onClick={expandAll}
            className="hover:text-brand-500 transition underline underline-offset-2"
          >
            Mở rộng tất cả
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={collapseAll}
            className="hover:text-brand-500 transition underline underline-offset-2"
          >
            Thu gọn tất cả
          </button>
        </div>
      }
      emptyTitle="Không có dữ liệu trong khoảng thời gian đã chọn."
      emptyDescription=""
      onRowClick={(item) => toggleExpand(item.itemId)}
      rowClassName={(item) =>
        expandedItemIds.has(item.itemId) ? 'bg-gray-50/60 dark:bg-gray-800/40' : ''
      }
      isRowExpanded={(item) => expandedItemIds.has(item.itemId)}
      renderExpandedRow={(item, visibleColumnCount) => {
        const primaryUnit = item.unit || 'ĐV';
        const subUnit = item.unit2 || '';
        return (
          <tr className="bg-gray-50/40 dark:bg-gray-800/20">
            <td colSpan={visibleColumnCount} className="py-3 px-6">
              <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 space-y-2">
                <div className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Các món tiêu thụ ({item.consumingProducts.length} món):
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {item.consumingProducts.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700"
                    >
                      <div>
                        <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                          {p.productName}
                          {p.isAddition && (
                            <span className="text-[10px] px-1 py-0.2 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                              Topping
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {p.quantitySold.toLocaleString('vi-VN')} ly × {p.quantityPerCup}{' '}
                          {subUnit || primaryUnit}/ly
                        </div>
                      </div>
                      <div className="text-right font-medium text-gray-800 dark:text-gray-200">
                        {p.totalConsumedBase.toLocaleString('vi-VN', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        <span className="text-[10px] text-gray-400">
                          {subUnit || primaryUnit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </td>
          </tr>
        );
      }}
    />
  );
}
