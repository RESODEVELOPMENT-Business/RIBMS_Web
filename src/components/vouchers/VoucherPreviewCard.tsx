'use client';

import React from 'react';
import {
  formatVndCurrency,
  type BrandCustomerProductOption,
  type SingleVoucherFormState,
} from '@/services/brandCustomerContracts';

interface VoucherPreviewCardProps {
  value: SingleVoucherFormState;
  products: BrandCustomerProductOption[];
  customerName?: string;
}

export function VoucherPreviewCard({
  value,
  products,
  customerName,
}: VoucherPreviewCardProps) {
  const selectedProduct = value.productId
    ? products.find((p) => p.id === value.productId)
    : undefined;

  let headline = 'Ưu đãi thành viên';
  if (value.rewardType === 1) {
    headline = `Giảm ${value.discountPercent || 0}%`;
  } else if (value.rewardType === 2) {
    headline = `Giảm ${formatVndCurrency(value.amount || 0)}`;
  } else if (value.rewardType === 4) {
    const qty = value.quantity || 1;
    headline = selectedProduct
      ? `Tặng ${qty} ly ${selectedProduct.name}`
      : `Tặng ${qty} ly miễn phí`;
  }

  const validityLabel = `${Math.max(1, value.validityDays || 30)} ngày từ lúc phát`;

  return (
    <div className="rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50 via-white to-emerald-50/50 p-4 dark:border-brand-500/30 dark:from-brand-500/10 dark:via-gray-900 dark:to-emerald-500/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full bg-brand-500/10 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
            Phát trực tiếp vào ví
          </span>
          <p className="mt-2 text-lg font-bold text-gray-900 dark:text-white">
            {value.note?.trim() || headline}
          </p>
          {value.note?.trim() && (
            <p className="text-xs font-medium text-brand-600 dark:text-brand-400">{headline}</p>
          )}
        </div>
        <div className="rounded-lg border border-dashed border-brand-300 bg-white/90 px-2.5 py-1.5 text-right font-mono text-xs font-bold text-brand-700 dark:border-brand-500/40 dark:bg-gray-800 dark:text-brand-300">
          {value.code?.trim() || 'TỰ SINH 8 KÝ TỰ'}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-gray-200/80 pt-2.5 text-xs text-gray-600 dark:border-gray-700 dark:text-gray-400">
        {value.rewardType === 1 && value.maxDiscountAmount ? (
          <span>Tối đa: {formatVndCurrency(value.maxDiscountAmount)}</span>
        ) : null}
        {value.minOrderAmount ? (
          <span>Đơn tối thiểu: {formatVndCurrency(value.minOrderAmount)}</span>
        ) : (
          <span>Không yêu cầu đơn tối thiểu</span>
        )}
        <span>Hiệu lực: {validityLabel}</span>
        {customerName && (
          <span className="font-medium text-gray-800 dark:text-gray-200">
            Người nhận: {customerName}
          </span>
        )}
      </div>
    </div>
  );
}
