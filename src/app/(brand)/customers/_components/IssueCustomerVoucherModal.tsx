'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { VoucherPreviewCard } from '@/components/vouchers/VoucherPreviewCard';
import { VoucherRewardFields } from '@/components/vouchers/VoucherRewardFields';
import {
  validateSingleVoucherForm,
  type BrandCustomerProductOption,
  type SingleVoucherFormState,
} from '@/services/brandCustomerContracts';
import { issueVoucherToCustomer } from '@/services/vouchers';

interface IssueCustomerVoucherModalProps {
  open: boolean;
  onClose: () => void;
  brandId: number;
  customer: {
    customerId: number;
    fullName: string;
    phone: string;
  } | null;
  products: BrandCustomerProductOption[];
  onIssued: () => void;
}

const DEFAULT_FORM: SingleVoucherFormState = {
  rewardType: 1,
  discountPercent: 15,
  maxDiscountAmount: 30000,
  amount: 20000,
  productId: null,
  quantity: 1,
  minOrderAmount: 0,
  validityDays: 30,
  code: '',
  note: '',
};

export function IssueCustomerVoucherModal({
  open,
  onClose,
  brandId,
  customer,
  products,
  onIssued,
}: IssueCustomerVoucherModalProps) {
  const [form, setForm] = useState<SingleVoucherFormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(DEFAULT_FORM);
      setSubmitting(false);
    }
  }, [open, customer?.customerId]);

  if (!open || !customer) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validationError = validateSingleVoucherForm(form);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        brandId,
        customerId: customer.customerId,
        code: form.code?.trim() ? form.code.trim().toUpperCase() : undefined,
        rewardType: form.rewardType,
        percentageBasisPoints:
          form.rewardType === 1 ? Math.round((form.discountPercent ?? 0) * 100) : undefined,
        maxDiscountAmount:
          form.rewardType === 1 && form.maxDiscountAmount && form.maxDiscountAmount > 0
            ? form.maxDiscountAmount
            : undefined,
        amount: form.rewardType === 2 ? (form.amount ?? 0) : undefined,
        productId: form.rewardType === 4 ? (form.productId ?? undefined) : undefined,
        quantity: form.rewardType === 4 ? (form.quantity ?? 1) : undefined,
        minOrderAmount: form.minOrderAmount && form.minOrderAmount > 0 ? form.minOrderAmount : undefined,
        validityDays: form.validityDays ?? 30,
        note: form.note?.trim() || undefined,
      };

      const res = await issueVoucherToCustomer(payload);
      const issuedCode = res?.data?.code || payload.code || '';
      toast.success(
        issuedCode
          ? `Đã phát voucher ${issuedCode} vào ví ${customer.fullName || customer.phone}.`
          : 'Đã phát voucher vào ví khách hàng.',
      );
      onIssued();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không thể phát voucher vào ví khách hàng.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4 dark:border-gray-800">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Phát voucher vào ví khách hàng
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Khách nhận:{' '}
              <span className="font-semibold text-gray-900 dark:text-white">
                {customer.fullName || 'Khách hàng'}
              </span>{' '}
              {customer.phone ? `(${customer.phone})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <VoucherPreviewCard
            value={form}
            products={products}
            customerName={customer.fullName || customer.phone}
          />

          <VoucherRewardFields
            value={form}
            onChange={setForm}
            products={products}
            disabled={submitting}
          />

          <div className="flex items-center justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-11 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-lg bg-brand-500 px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Đang phát...' : 'Phát vào ví khách'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
