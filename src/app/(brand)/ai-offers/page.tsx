'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getBrands, type Brand } from '@/services/brands';
import { getStores } from '@/services/stores';
import { useAuthStore } from '@/store/authStore';
import {
  AI_OFFER_SCENARIO_META,
  type AiOfferBatchSummary,
  type AiOfferScenarioId,
  type AiOfferScenarioMode,
  type AiOfferUpliftReport,
  type BrandAiOfferConfig,
  type BrandAiOfferScenarioConfig,
  approveAiOfferBatch,
  getAiOfferBatches,
  getAiOfferConfig,
  getAiOfferUpliftReport,
  rejectAiOfferBatch,
  syncBomCogs,
  triggerAiOfferJobs,
  upsertAiOfferConfig,
} from '@/services/aiOffers';

type ActiveTab = 'config' | 'batches' | 'uplift';

interface PilotStoreOption {
  id: number;
  name: string;
  address: string;
  active: boolean;
}

const SCENARIO_IDS: AiOfferScenarioId[] = [1, 2, 3, 4, 5, 6];

const DEFAULT_SCENARIOS: BrandAiOfferScenarioConfig[] = SCENARIO_IDS.map((id, idx) => ({
  scenario: id,
  mode: 0,
  priority: idx + 1,
  lookbackDays: 60,
  defaultParamsJson: null,
}));

const formatVnd = (value: number) =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(value))}đ`;

const formatModeLabel = (mode: AiOfferScenarioMode) => {
  if (mode === 2) return 'AutoPilot (Tự động)';
  if (mode === 1) return 'ApprovalRequired (Chờ duyệt)';
  return 'Disabled (Tắt)';
};

export default function AiOffersAdminPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'Administrator';

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<number | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<ActiveTab>('config');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingCogs, setSyncingCogs] = useState(false);
  const [runningJobs, setRunningJobs] = useState(false);
  const [processingBatchId, setProcessingBatchId] = useState<string | null>(null);

  const [config, setConfig] = useState<BrandAiOfferConfig>({
    brandId: 0,
    isConfigured: false,
    isPilotEnabled: false,
    pilotStoreIds: [],
    controlPercent: 15,
    minGrossMarginPercent: 30,
    dailyBudgetCap: 1000000,
    dripPointVndCost: 100,
    maxLifecycleOffersPerWeek: 2,
    scenarioCooldownDays: 7,
    allowUncostedFallback: false,
    fallbackCogsRatio: 0.35,
    useMlScoring: false,
    scenarios: DEFAULT_SCENARIOS,
  });
  const [stores, setStores] = useState<PilotStoreOption[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [storeSearch, setStoreSearch] = useState('');
  const [batches, setBatches] = useState<AiOfferBatchSummary[]>([]);
  const [uplift, setUplift] = useState<AiOfferUpliftReport | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    void (async () => {
      try {
        const res = await getBrands();
        const list: Brand[] = Array.isArray(res?.data) ? res.data : [];
        if (active) {
          setBrands(list);
          if (list.length > 0 && !selectedBrandId) {
            setSelectedBrandId(Number(list[0].Id));
          }
        }
      } catch (err) {
        console.error('Failed to load brands:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin, selectedBrandId]);

  const effectiveBrandId = isAdmin ? selectedBrandId : undefined;

  const loadAll = useCallback(async () => {
    if (isAdmin && !effectiveBrandId) {
      setStores([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadingStores(true);
    const storeQueryBrandId = effectiveBrandId ?? user?.brandId ?? undefined;
    try {
      const [cfgRes, batchRes, upliftRes, storesRes] = await Promise.all([
        getAiOfferConfig(effectiveBrandId),
        getAiOfferBatches({ brandId: effectiveBrandId }),
        getAiOfferUpliftReport({ brandId: effectiveBrandId }),
        getStores(1, 200, storeQueryBrandId).catch(() => null),
      ]);

      const rawStorePayload = storesRes?.data?.items ?? storesRes?.data;
      if (Array.isArray(rawStorePayload)) {
        const mappedStores: PilotStoreOption[] = rawStorePayload
          .map((item: Record<string, unknown>) => ({
            id: Number(item.id ?? item.storeId ?? 0),
            name: String(item.name ?? item.storeName ?? `Cửa hàng #${item.id ?? item.storeId ?? ''}`),
            address: item.address ? String(item.address) : '',
            active: item.active !== false && item.isAvailable !== false,
          }))
          .filter((s) => Number.isInteger(s.id) && s.id > 0);
        setStores(mappedStores);
      } else {
        setStores([]);
      }

      if (cfgRes?.data) {
        const mergedScenarios = SCENARIO_IDS.map((id, idx) => {
          const found = cfgRes.data!.scenarios?.find((s) => s.scenario === id);
          return (
            found ?? {
              scenario: id,
              mode: 0 as AiOfferScenarioMode,
              priority: idx + 1,
              lookbackDays: 60,
              defaultParamsJson: null,
            }
          );
        });
        setConfig({ ...cfgRes.data, scenarios: mergedScenarios });
      }

      if (Array.isArray(batchRes?.data)) {
        setBatches(batchRes.data);
      }

      if (upliftRes?.data) {
        setUplift(upliftRes.data);
      }
    } catch (err) {
      console.error('Failed to load AI Offers data:', err);
      toast.error('Không thể tải dữ liệu AI Offer Cá nhân hóa.');
    } finally {
      setLoading(false);
      setLoadingStores(false);
    }
  }, [isAdmin, effectiveBrandId, user?.brandId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    const knownIds = new Set(stores.map((s) => s.id));
    const missingSaved: PilotStoreOption[] = (config.pilotStoreIds ?? [])
      .filter((id) => !knownIds.has(id))
      .map((id) => ({ id, name: `Cửa hàng #${id}`, address: 'Không nằm trong trang danh sách đầu', active: true }));
    const combined = [...stores, ...missingSaved];
    if (!q) return combined;
    return combined.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        String(s.id).includes(q),
    );
  }, [stores, config.pilotStoreIds, storeSearch]);

  const togglePilotStore = (storeId: number) => {
    setConfig((prev) => {
      const current = prev.pilotStoreIds ?? [];
      const exists = current.includes(storeId);
      const next = exists ? current.filter((id) => id !== storeId) : [...current, storeId];
      return { ...prev, pilotStoreIds: next };
    });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdmin && !effectiveBrandId) {
      toast.error('Vui lòng chọn thương hiệu trước khi lưu.');
      return;
    }
    setSaving(true);
    try {
      const res = await upsertAiOfferConfig({
        brandId: effectiveBrandId,
        isPilotEnabled: config.isPilotEnabled,
        pilotStoreIds: config.pilotStoreIds ?? [],
        controlPercent: config.controlPercent,
        minGrossMarginPercent: config.minGrossMarginPercent,
        dailyBudgetCap: config.dailyBudgetCap,
        dripPointVndCost: config.dripPointVndCost,
        maxLifecycleOffersPerWeek: config.maxLifecycleOffersPerWeek,
        scenarioCooldownDays: config.scenarioCooldownDays,
        allowUncostedFallback: config.allowUncostedFallback,
        fallbackCogsRatio: config.allowUncostedFallback ? config.fallbackCogsRatio ?? 0.35 : null,
        useMlScoring: config.useMlScoring,
        scenarios: config.scenarios.map((s) => ({
          scenario: s.scenario,
          mode: s.mode,
          priority: s.priority,
          lookbackDays: s.lookbackDays,
          defaultParamsJson: s.defaultParamsJson,
        })),
      });

      if (res?.status === 200) {
        toast.success('Đã lưu cấu hình Pilot & Guardrail thành công.');
        await loadAll();
      } else {
        toast.error(res?.message ?? 'Lưu cấu hình thất bại.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Lỗi khi lưu cấu hình AI Offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleScenarioModeChange = (scenarioId: AiOfferScenarioId, mode: AiOfferScenarioMode) => {
    setConfig((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((s) => (s.scenario === scenarioId ? { ...s, mode } : s)),
    }));
  };

  const handleSyncBomCogs = async () => {
    if (isAdmin && !effectiveBrandId) {
      toast.error('Vui lòng chọn thương hiệu trước.');
      return;
    }
    setSyncingCogs(true);
    try {
      const res = await syncBomCogs({ brandId: effectiveBrandId, overwriteExisting: false });
      if (res?.status === 200 && res.data) {
        toast.success(
          `Đã đồng bộ ${res.data.hangHoaItemsSynced} vật tư Hàng Hóa & cập nhật giá vốn cho ${res.data.cogsResult.updatedCount} SKU.`,
        );
        await loadAll();
      } else {
        toast.error(res?.message ?? 'Đồng bộ giá vốn BOM thất bại.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Không thể đồng bộ giá vốn từ Hàng Hóa.');
    } finally {
      setSyncingCogs(false);
    }
  };

  const handleRunJobs = async () => {
    if (isAdmin && !effectiveBrandId) {
      toast.error('Vui lòng chọn thương hiệu trước.');
      return;
    }
    setRunningJobs(true);
    try {
      const res = await triggerAiOfferJobs(effectiveBrandId);
      if (res?.status === 200) {
        toast.success('Đã chạy Profiler & tạo đề xuất Lifecycle mới.');
        await loadAll();
      } else {
        toast.error(res?.message ?? 'Không thể chạy job thủ công.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Lỗi khi chạy job AI Offer.');
    } finally {
      setRunningJobs(false);
    }
  };

  const handleApproveBatch = async (batchId: string) => {
    if (processingBatchId) return;
    setProcessingBatchId(batchId);
    try {
      const res = await approveAiOfferBatch(batchId, effectiveBrandId);
      if (res?.status === 200) {
        toast.success(res.message ?? 'Đã duyệt batch thành công.');
        await loadAll();
      } else {
        toast.error(res?.message ?? 'Duyệt batch thất bại.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Lỗi khi duyệt batch.');
    } finally {
      setProcessingBatchId(null);
    }
  };

  const handleRejectBatch = async (batchId: string) => {
    if (processingBatchId) return;
    setProcessingBatchId(batchId);
    try {
      const res = await rejectAiOfferBatch(batchId, effectiveBrandId);
      if (res?.status === 200) {
        toast.success(res.message ?? 'Đã từ chối batch.');
        await loadAll();
      } else {
        toast.error(res?.message ?? 'Từ chối batch thất bại.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Lỗi khi từ chối batch.');
    } finally {
      setProcessingBatchId(null);
    }
  };

  const pendingBatchesCount = batches.filter((b) => b.status === 'PendingApproval').length;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            AI Offer Cá nhân hóa (6 Tình huống)
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Kiểm soát biên lợi nhuận gộp, ngân sách ngày, chế độ AutoPilot/Chờ duyệt và đo lường đối chứng Target vs. Control.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <select
              aria-label="Chọn thương hiệu"
              value={selectedBrandId ?? ''}
              onChange={(e) => setSelectedBrandId(e.target.value ? Number(e.target.value) : undefined)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
            >
              <option value="">-- Chọn Brand --</option>
              {brands.map((b) => (
                <option key={b.Id} value={b.Id}>
                  {b.BrandName ?? `Brand #${b.Id}`}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleSyncBomCogs}
            disabled={syncingCogs}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {syncingCogs ? 'Đang tính giá vốn...' : 'Tính giá vốn từ Hàng Hóa & BOM'}
          </button>
          <button
            type="button"
            onClick={handleRunJobs}
            disabled={runningJobs}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {runningJobs ? 'Đang chạy...' : 'Chạy Profiler & Quét Offer'}
          </button>
        </div>
      </div>

      {uplift && uplift.uncostedActiveSkuCount > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-warning-200 bg-warning-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-warning-800">
            Cảnh báo: Hiện có <strong>{uplift.uncostedActiveSkuCount}</strong> SKU đang bán chưa có giá vốn (<code>PriceCogs</code>). Hệ thống sẽ tự động loại các SKU này khỏi ưu đãi Cross-Sell &amp; Combo để bảo vệ biên lợi nhuận.
          </p>
          <button
            type="button"
            onClick={handleSyncBomCogs}
            disabled={syncingCogs}
            className="shrink-0 rounded-lg bg-warning-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-warning-600"
          >
            Tự điền từ BOM ngay
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab('config')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === 'config'
              ? 'border-brand-500 text-brand-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Cấu hình Pilot &amp; Guardrail
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('batches')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === 'batches'
              ? 'border-brand-500 text-brand-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Hàng đợi Duyệt Batch
          {pendingBatchesCount > 0 && (
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-600">
              {pendingBatchesCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('uplift')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === 'uplift'
              ? 'border-brand-500 text-brand-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Hiệu quả Target vs. Control
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Đang tải dữ liệu...
        </div>
      ) : activeTab === 'config' ? (
        <form onSubmit={handleSaveConfig} className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Trạng thái Pilot &amp; Ngưỡng An toàn Tài chính</h2>
                <p className="text-xs text-gray-500">Bật pilot cho toàn Brand hoặc giới hạn theo danh sách Store ID.</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={config.isPilotEnabled}
                  onChange={(e) => setConfig((p) => ({ ...p, isPilotEnabled: e.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 text-brand-500"
                />
                Bật Pilot cho Brand
              </label>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Biên lợi nhuận gộp tối thiểu sau ưu đãi (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={95}
                  step={0.5}
                  value={config.minGrossMarginPercent}
                  onChange={(e) => setConfig((p) => ({ ...p, minGrossMarginPercent: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Trần ngân sách khuyến mãi / ngày (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={config.dailyBudgetCap}
                  onChange={(e) => setConfig((p) => ({ ...p, dailyBudgetCap: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Tỷ lệ nhóm đối chứng Control (10–20%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={config.controlPercent}
                  onChange={(e) => setConfig((p) => ({ ...p, controlPercent: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Chi phí quy đổi 1 điểm DRIP (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10}
                  value={config.dripPointVndCost}
                  onChange={(e) => setConfig((p) => ({ ...p, dripPointVndCost: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Tối đa offer Lifecycle / tuần / khách
                </label>
                <input
                  type="number"
                  min={0}
                  max={21}
                  value={config.maxLifecycleOffersPerWeek}
                  onChange={(e) => setConfig((p) => ({ ...p, maxLifecycleOffersPerWeek: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Thời gian nghỉ lặp lại cùng tình huống (ngày)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={config.scenarioCooldownDays}
                  onChange={(e) => setConfig((p) => ({ ...p, scenarioCooldownDays: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-3 border-t border-gray-100 pt-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <label htmlFor="pilot-store-search" className="block text-xs font-semibold text-gray-800">
                      Phạm vi cửa hàng áp dụng Pilot
                    </label>
                    <p className="mt-0.5 text-xs text-gray-500">
                      Không chọn cửa hàng nào = áp dụng cho toàn Brand. Tick chọn để chỉ thí điểm tại các cửa hàng cụ thể.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                        (config.pilotStoreIds ?? []).length === 0
                          ? 'bg-brand-50 text-brand-700'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {(config.pilotStoreIds ?? []).length === 0
                        ? 'Toàn bộ Brand'
                        : `Đã chọn ${config.pilotStoreIds.length} cửa hàng`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          pilotStoreIds: stores.filter((s) => s.active).map((s) => s.id),
                        }))
                      }
                      disabled={stores.length === 0}
                      className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50 active:scale-[0.98] disabled:opacity-40"
                    >
                      Chọn tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, pilotStoreIds: [] }))}
                      disabled={(config.pilotStoreIds ?? []).length === 0}
                      className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-50 active:scale-[0.98] disabled:opacity-40"
                    >
                      Áp dụng toàn Brand
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <input
                    id="pilot-store-search"
                    type="search"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="Tìm nhanh theo tên cửa hàng, địa chỉ hoặc Store ID..."
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                {loadingStores ? (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-16 animate-pulse rounded-lg border border-gray-200 bg-gray-100" />
                    ))}
                  </div>
                ) : filteredStores.length === 0 ? (
                  <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50/70 px-4 py-6 text-center">
                    <p className="text-sm font-medium text-gray-700">
                      {stores.length === 0
                        ? 'Không tìm thấy cửa hàng nào cho thương hiệu này.'
                        : 'Không có cửa hàng phù hợp với từ khóa tìm kiếm.'}
                    </p>
                    {storeSearch && (
                      <button
                        type="button"
                        onClick={() => setStoreSearch('')}
                        className="mt-2 rounded-lg border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                      >
                        Xóa tìm kiếm
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 max-h-64 overflow-y-auto pr-1">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredStores.map((store) => {
                        const checked = (config.pilotStoreIds ?? []).includes(store.id);
                        return (
                          <label
                            key={store.id}
                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition active:scale-[0.99] ${
                              checked
                                ? 'border-brand-500 bg-brand-50/70'
                                : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePilotStore(store.id)}
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-sm font-medium text-gray-900">
                                  {store.name}
                                </span>
                                <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-gray-600">
                                  #{store.id}
                                </span>
                              </div>
                              {store.address && (
                                <p className="mt-0.5 truncate text-xs text-gray-500">
                                  {store.address}
                                </p>
                              )}
                              {!store.active && (
                                <span className="mt-1 inline-block rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                                  Tạm ngưng
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="text-base font-semibold text-gray-900">
              Chế độ vận hành 6 Tình huống (AutoPilot / Chờ duyệt / Tắt)
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Brand Admin có thể bật trực tiếp chế độ AutoPilot hoặc yêu cầu duyệt trước theo từng tình huống.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Tình huống</th>
                    <th className="px-4 py-3">Kênh</th>
                    <th className="px-4 py-3">Mô tả hành vi</th>
                    <th className="px-4 py-3">Chế độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {config.scenarios.map((sc) => {
                    const meta = AI_OFFER_SCENARIO_META[sc.scenario];
                    return (
                      <tr key={sc.scenario}>
                        <td className="px-4 py-3 font-medium text-gray-900">
                          S{sc.scenario}. {meta.name}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600">{meta.group}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{meta.desc}</td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Mode S${sc.scenario}`}
                            value={sc.mode}
                            onChange={(e) =>
                              handleScenarioModeChange(sc.scenario, Number(e.target.value) as AiOfferScenarioMode)
                            }
                            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800"
                          >
                            <option value={0}>{formatModeLabel(0)}</option>
                            <option value={1}>{formatModeLabel(1)}</option>
                            <option value={2}>{formatModeLabel(2)}</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
              </button>
            </div>
          </div>
        </form>
      ) : activeTab === 'batches' ? (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-base font-semibold text-gray-900">Hàng đợi Duyệt Batch Lifecycle</h2>
          {batches.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">Chưa có batch đề xuất nào đang chờ duyệt.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Tình huống</th>
                    <th className="px-4 py-3">Số khách</th>
                    <th className="px-4 py-3">Chi phí ước tính</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {batches.map((b) => (
                    <tr key={b.batchId}>
                      <td className="px-4 py-3 font-mono text-xs text-gray-700">{b.batchId.slice(0, 8)}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">
                        S{b.primaryScenario}. {AI_OFFER_SCENARIO_META[b.primaryScenario]?.name ?? b.primaryScenario}
                      </td>
                      <td className="px-4 py-3">{b.totalCustomers}</td>
                      <td className="px-4 py-3">{formatVnd(b.estimatedTotalCost)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            b.status === 'PendingApproval'
                              ? 'bg-warning-100 text-warning-700'
                              : b.status === 'Approved'
                                ? 'bg-success-100 text-success-700'
                                : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {b.status === 'PendingApproval' && (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              disabled={processingBatchId === b.batchId}
                              onClick={() => handleApproveBatch(b.batchId)}
                              className="rounded-lg bg-success-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-success-600 disabled:opacity-50"
                            >
                              {processingBatchId === b.batchId ? 'Đang xử lý...' : 'Duyệt & Gửi'}
                            </button>
                            <button
                              type="button"
                              disabled={processingBatchId === b.batchId}
                              onClick={() => handleRejectBatch(b.batchId)}
                              className="rounded-lg border border-error-300 px-3 py-1.5 text-xs font-semibold text-error-600 hover:bg-error-50 disabled:opacity-50"
                            >
                              Từ chối
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">Lợi nhuận ròng tăng thêm (Target - Control)</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {formatVnd(uplift?.incrementalNetMargin ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">Tỷ lệ chuyển đổi Target</p>
              <p className="mt-2 text-2xl font-bold text-brand-600">
                {(uplift?.target.conversionRatePercent ?? 0).toFixed(2)}%
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {uplift?.target.redeemedCount ?? 0} / {uplift?.target.totalDecisions ?? 0} quyết định
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">Nhóm đối chứng Control</p>
              <p className="mt-2 text-2xl font-bold text-gray-700">
                {(uplift?.control.conversionRatePercent ?? 0).toFixed(2)}%
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {uplift?.control.totalDecisions ?? 0} lượt giữ đối chứng
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">Ngân sách đã dùng hôm nay</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {formatVnd(uplift?.todayBudgetUsed ?? 0)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Trần: {formatVnd(uplift?.dailyBudgetCap ?? 0)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="text-base font-semibold text-gray-900">Phân rã Hiệu quả theo 6 Tình huống</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Tình huống</th>
                    <th className="px-4 py-3">Target (Redeemed/Total)</th>
                    <th className="px-4 py-3">Control (Holdout)</th>
                    <th className="px-4 py-3">Doanh thu Target</th>
                    <th className="px-4 py-3">Chi phí Offer</th>
                    <th className="px-4 py-3">Lãi ròng tăng thêm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(uplift?.byScenario ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-sm text-gray-500">
                        Chưa có dữ liệu phát sinh trong 30 ngày gần nhất.
                      </td>
                    </tr>
                  ) : (
                    uplift!.byScenario.map((row) => (
                      <tr key={row.scenario}>
                        <td className="px-4 py-3 font-medium text-gray-900">
                          S{row.scenario}. {AI_OFFER_SCENARIO_META[row.scenario]?.name ?? row.scenarioName}
                        </td>
                        <td className="px-4 py-3">
                          {row.target.redeemedCount} / {row.target.totalDecisions} ({row.target.conversionRatePercent.toFixed(1)}%)
                        </td>
                        <td className="px-4 py-3">{row.control.totalDecisions}</td>
                        <td className="px-4 py-3">{formatVnd(row.target.grossRevenue)}</td>
                        <td className="px-4 py-3">{formatVnd(row.target.offerCost)}</td>
                        <td
                          className={`px-4 py-3 font-semibold ${
                            row.incrementalNetMargin >= 0 ? 'text-success-600' : 'text-error-600'
                          }`}
                        >
                          {formatVnd(row.incrementalNetMargin)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
