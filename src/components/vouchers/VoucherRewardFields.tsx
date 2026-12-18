'use client';

import React from 'react';
import { BrandProductPicker } from '@/app/(brand)/loyalty-tiers/components/BrandProductPicker';
import type { BrandCustomerProductOption, SingleVoucherFormState } from '@/services/brandCustomerContracts';

interface VoucherRewardFieldsProps {
  value: SingleVoucherFormState;
  onChange: (next: SingleVoucherFormState) => void;
  products: BrandCustomerProductOption[];
  disabled?: boolean;
}

const inputClass =
  'mt-1.5 block h-11 w-full rounded-lg border border-gray-300 bg-white px-3.5 text-sm text-gray-900 shadow-theme-xs transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-white';

const labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300';

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function VoucherRewardFields({
  value,
  onChange,
  products,
  disabled = false,
}: VoucherRewardFieldsProps) {
  const productOptions = products.map((p) => ({
    id: p.id,
    name: p.categoryName ? `${p.name} (${p.categoryName})` : p.name,
    active: true,
  }));

  const update = (patch: Partial<SingleVoucherFormState>) => {
    onChange({ ...value, ...patch });
  };

  return (
    <div className="space-y-4">
      <div>
        <span className={labelClass}>Loại ưu đãi</span>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {[
            { type: 1 as const, label: 'Giảm %' },
            { type: 2 as const, label: 'Giảm tiền VNĐ' },
            { type: 4 as const, label: 'Tặng món' },
          ].map((opt) => {
            const active = value.rewardType === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                disabled={disabled}
                onClick={() => update({ rewardType: opt.type })}
                className={`h-10 rounded-lg border text-sm font-semibold transition ${
                  active
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {value.rewardType === 1 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Phần trăm giảm (%)</label>
            <input
              type="number"
              min={1}
              max={100}
              disabled={disabled}
              value={value.discountPercent ?? ''}
              onChange={(e) =>
                update({ discountPercent: e.target.value === '' ? null : Number(e.target.value) })
              }
              placeholder="VD: 20"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Giảm tối đa (VNĐ, tùy chọn)</label>
            <input
              type="number"
              min={0}
              step={1000}
              disabled={disabled}
              value={value.maxDiscountAmount ?? ''}
              onChange={(e) =>
                update({ maxDiscountAmount: e.target.value === '' ? null : Number(e.target.value) })
              }
              placeholder="Không giới hạn"
              className={inputClass}
            />
          </div>
        </div>
      )}

      {value.rewardType === 2 && (
        <div>
          <label className={labelClass}>Số tiền giảm (VNĐ)</label>
          <input
            type="number"
            min={1000}
            step={1000}
            disabled={disabled}
            value={value.amount ?? ''}
            onChange={(e) => update({ amount: e.target.value === '' ? null : Number(e.target.value) })}
            placeholder="VD: 30000"
            className={inputClass}
          />
        </div>
      )}

      {value.rewardType === 4 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <BrandProductPicker
              label="Sản phẩm tặng (thuộc thương hiệu)"
              value={value.productId ?? null}
              options={productOptions}
              onChange={(productId) => update({ productId })}
              disabled={disabled}
              emptyLabel="Chọn món cụ thể..."
            />
          </div>
          <div>
            <label className={labelClass}>Số lượng ly (1–10)</label>
            <input
              type="number"
              min={1}
              max={10}
              disabled={disabled}
              value={value.quantity ?? ''}
              onChange={(e) =>
                update({ quantity: e.target.value === '' ? null : Number(e.target.value) })
              }
              className={inputClass}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Đơn tối thiểu (VNĐ, tùy chọn)</label>
          <input
            type="number"
            min={0}
            step={1000}
            disabled={disabled}
            value={value.minOrderAmount ?? ''}
            onChange={(e) =>
              update({ minOrderAmount: e.target.value === '' ? null : Number(e.target.value) })
            }
            placeholder="0"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Hiệu lực (ngày, 1–365)</label>
          <input
            type="number"
            min={1}
            max={365}
            disabled={disabled}
            value={value.validityDays ?? ''}
            onChange={(e) =>
              update({ validityDays: e.target.value === '' ? null : Number(e.target.value) })
            }
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Mã voucher tùy chỉnh (để trống để tự sinh)</label>
        <div className="mt-1.5 flex gap-2">
          <input
            type="text"
            maxLength={100}
            disabled={disabled}
            value={value.code ?? ''}
            onChange={(e) => update({ code: e.target.value.toUpperCase() })}
            placeholder="VD: VIPGOLD2026"
            className="block h-11 flex-1 rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-mono uppercase text-gray-900 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => update({ code: generateRandomCode() })}
            className="h-11 rounded-lg border border-gray-300 bg-gray-50 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            Tạo ngẫu nhiên
          </button>
        </div>
      </div>

      <div>
        <label className={labelClass}>Ghi chú / Tiêu đề hiển thị trên ví khách (tùy chọn)</label>
        <input
          type="text"
          maxLength={500}
          disabled={disabled}
          value={value.note ?? ''}
          onChange={(e) => update({ note: e.target.value })}
          placeholder="VD: Quà tri ân khách hàng VIP tháng 12"
          className={inputClass}
        />
      </div>
    </div>
  );
}
