'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  formatVndCurrency,
  setBrandCustomerTier,
  type BrandCustomerTierOption,
} from '@/services/brandCustomers';

interface CustomerTierOverrideModalProps {
  open: boolean;
  onClose: () => void;
  brandId?: number;
  customerId: number;
  customerName: string;
  currentTierId?: number | null;
  currentTierName?: string | null;
  isManualTier: boolean;
  lifetimeEligibleSpend: number;
  tiers: BrandCustomerTierOption[];
  onUpdated: () => void;
}

export function CustomerTierOverrideModal({
  open,
  onClose,
  brandId,
  customerId,
  customerName,
  currentTierId,
  currentTierName,
  isManualTier,
  lifetimeEligibleSpend,
  tiers,
  onUpdated,
}: CustomerTierOverrideModalProps) {
  const [mode, setMode] = useState<'Manual' | 'Auto'>('Manual');
  const [selectedTierId, setSelectedTierId] = useState<number | ''>('');
  const [grantTierBenefits, setGrantTierBenefits] = useState(true);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sortedTiers = useMemo(
    () => [...tiers].sort((a, b) => a.minSpend - b.minSpend || a.sortOrder - b.sortOrder),
    [tiers],
  );

  const currentTier = useMemo(
    () => sortedTiers.find((t) => t.id === currentTierId) ?? null,
    [sortedTiers, currentTierId],
  );

  const targetTier = useMemo(
    () => (selectedTierId ? sortedTiers.find((t) => t.id === Number(selectedTierId)) ?? null : null),
    [sortedTiers, selectedTierId],
  );

  const isUpwardMove =
    mode === 'Manual' &&
    targetTier !== null &&
    (currentTier === null ? targetTier.minSpend > 0 : targetTier.minSpend > currentTier.minSpend);

  useEffect(() => {
    if (!open) return;
    setMode('Manual');
    const nextHigher =
      sortedTiers.find((t) => (currentTier ? t.minSpend > currentTier.minSpend : t.minSpend > 0)) ??
      sortedTiers[sortedTiers.length - 1];
    setSelectedTierId(nextHigher ? nextHigher.id : '');
    setGrantTierBenefits(true);
    setReason('');
    setSubmitting(false);
  }, [open, sortedTiers, currentTier]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === 'Manual' && !selectedTierId) {
      toast.error('Vui lòng chọn hạng thành viên đích.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await setBrandCustomerTier(customerId, {
        brandId,
        mode,
        tierId: mode === 'Manual' ? Number(selectedTierId) : null,
        grantTierBenefits: mode === 'Manual' && isUpwardMove ? grantTierBenefits : false,
        reason: reason.trim() || undefined,
      });

      if (res.data?.benefitsWarning) {
        toast.warning(res.data.benefitsWarning, { duration: 7000 });
      } else {
        toast.success(res.message || 'Cập nhật hạng thành viên thành công.');
      }

      onUpdated();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không thể cập nhật hạng thành viên.';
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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-800 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4 dark:border-gray-800">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Thiết lập hạng thành viên
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {customerName} — Hạng hiện tại:{' '}
              <span className="font-semibold text-gray-900 dark:text-white">
                {currentTierName || 'Chưa xếp hạng'}
              </span>
              {isManualTier ? ' (Đang ghim thủ công)' : ' (Tự động)'}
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setMode('Manual')}
              className={`h-11 rounded-lg border text-sm font-semibold transition ${
                mode === 'Manual'
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
              }`}
            >
              Ghim hạng cố định
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setMode('Auto')}
              className={`h-11 rounded-lg border text-sm font-semibold transition ${
                mode === 'Auto'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
              }`}
            >
              Tự động theo chi tiêu (Auto)
            </button>
          </div>

          {mode === 'Manual' ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Chọn hạng đích (chỉ áp dụng cho thương hiệu này)
                </label>
                <select
                  value={selectedTierId}
                  disabled={submitting}
                  onChange={(e) => setSelectedTierId(e.target.value ? Number(e.target.value) : '')}
                  className="mt-1.5 block h-11 w-full rounded-lg border border-gray-300 bg-white px-3.5 text-sm text-gray-900 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value="">Chọn hạng...</option>
                  {sortedTiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tierName} — Ngưỡng {formatVndCurrency(t.minSpend)} (×{t.earnMultiplier})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                  Hạng ghim thủ công sẽ được giữ cố định, không bị tự hạ hạng ở các đơn hàng sau. Nếu chi tiêu thực vượt lên hạng cao hơn, hệ thống sẽ tự nâng tiếp.
                </p>
              </div>

              <label
                className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                  isUpwardMove
                    ? 'border-brand-200 bg-brand-50/50 dark:border-brand-500/30 dark:bg-brand-500/10'
                    : 'border-gray-200 bg-gray-50 opacity-70 dark:border-gray-800 dark:bg-gray-800/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isUpwardMove && grantTierBenefits}
                  disabled={!isUpwardMove || submitting}
                  onChange={(e) => setGrantTierBenefits(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                <div className="text-sm">
                  <span className="font-semibold text-gray-900 dark:text-white">
                    Tặng kèm quà lên hạng & gói voucher tháng của hạng mới
                  </span>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {isUpwardMove
                      ? 'Tự động phát gói quà thăng hạng + gói ưu đãi tháng theo cấu hình /loyalty-tiers (không phát trùng nếu khách đã nhận).'
                      : 'Chỉ áp dụng khi chọn hạng cao hơn hạng hiện tại.'}
                  </p>
                </div>
              </label>
            </>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
              Hệ thống sẽ gỡ cờ ghim thủ công và tính lại hạng dựa trên chi tiêu tích lũy thực tại thương hiệu:{' '}
              <span className="font-bold">{formatVndCurrency(lifetimeEligibleSpend)}</span>.
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Lý do thay đổi (lưu vào lịch sử hạng)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              disabled={submitting}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                mode === 'Manual'
                  ? 'VD: Khách VIP đối tác / Chăm sóc đặc biệt'
                  : 'VD: Trả về tự động sau khi kết thúc chương trình đối tác'
              }
              className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-theme-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />
          </div>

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
              {submitting ? 'Đang lưu...' : 'Xác nhận cập nhật'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
