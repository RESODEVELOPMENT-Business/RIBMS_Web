import { apiClient } from './apiClient';

export type AiOfferScenarioId = 1 | 2 | 3 | 4 | 5 | 6;
export type AiOfferScenarioMode = 0 | 1 | 2; // 0=Disabled, 1=ApprovalRequired, 2=AutoPilot

export const AI_OFFER_SCENARIO_META: Record<
  AiOfferScenarioId,
  { name: string; group: 'Lifecycle (Push)' | 'In-Cart (App & POS)'; desc: string }
> = {
  1: {
    name: 'Tăng tần suất mua',
    group: 'Lifecycle (Push)',
    desc: 'Khách mua 2–5 lần/tháng → thưởng thêm DRIP cho lần mua kế tiếp',
  },
  2: {
    name: 'Thói quen cà phê sáng',
    group: 'Lifecycle (Push)',
    desc: 'Khách hay mua sáng T2–T6 nhưng bỏ >= 2 ngày → thưởng DRIP quay lại trong 48h',
  },
  3: {
    name: 'Tăng giá trị đơn (AOV)',
    group: 'In-Cart (App & POS)',
    desc: 'Giỏ hàng thấp hơn mức AOV mục tiêu → đề xuất mốc giảm giá nâng bill',
  },
  4: {
    name: 'Bán kèm sản phẩm (Cross-Sell)',
    group: 'In-Cart (App & POS)',
    desc: 'Gợi ý bánh/món phụ mua kèm theo ma trận SKU có sẵn giá vốn',
  },
  5: {
    name: 'Kéo khách quay lại (Win-Back)',
    group: 'Lifecycle (Push)',
    desc: 'Vượt quá 2 lần chu kỳ quay lại cá nhân → cấp LoyaltyWalletVoucher hạn 3 ngày',
  },
  6: {
    name: 'Tăng số ly / đơn (Ly thứ 3)',
    group: 'In-Cart (App & POS)',
    desc: 'Giỏ đang có >= 2 ly → đề xuất combo giảm giá cho ly thứ 3',
  },
};

export type BrandAiOfferScenarioConfig = {
  scenario: AiOfferScenarioId;
  scenarioName?: string;
  mode: AiOfferScenarioMode;
  priority: number;
  lookbackDays: number;
  defaultParamsJson?: string | null;
};

export type BrandAiOfferConfig = {
  brandId: number;
  isConfigured: boolean;
  isPilotEnabled: boolean;
  pilotStoreIds: number[];
  controlPercent: number;
  minGrossMarginPercent: number;
  dailyBudgetCap: number;
  dripPointVndCost: number;
  maxLifecycleOffersPerWeek: number;
  scenarioCooldownDays: number;
  allowUncostedFallback: boolean;
  fallbackCogsRatio?: number | null;
  useMlScoring: boolean;
  updatedAt?: string;
  scenarios: BrandAiOfferScenarioConfig[];
};

export type UpsertBrandAiOfferConfigPayload = {
  brandId?: number;
  isPilotEnabled: boolean;
  pilotStoreIds: number[];
  controlPercent: number;
  minGrossMarginPercent: number;
  dailyBudgetCap: number;
  dripPointVndCost: number;
  maxLifecycleOffersPerWeek: number;
  scenarioCooldownDays: number;
  allowUncostedFallback: boolean;
  fallbackCogsRatio?: number | null;
  useMlScoring: boolean;
  scenarios: Array<{
    scenario: AiOfferScenarioId;
    mode: AiOfferScenarioMode;
    priority: number;
    lookbackDays: number;
    defaultParamsJson?: string | null;
  }>;
};

export type AiOfferBatchSummary = {
  batchId: string;
  brandId: number;
  primaryScenario: AiOfferScenarioId;
  status: 'PendingApproval' | 'Approved' | 'Rejected' | 'Expired';
  totalCustomers: number;
  pendingCount: number;
  activeOrRedeemedCount: number;
  rejectedCount: number;
  estimatedTotalCost: number;
  averageEstimatedMarginPercent?: number | null;
  createdAt: string;
  earliestExpiresAt: string;
};

export type SyncBomCogsResponse = {
  hangHoaItemsSynced: number;
  cogsResult: {
    brandId: number;
    totalProductsChecked: number;
    updatedCount: number;
    skippedExistingCount: number;
    missingBomCount: number;
    missingMaterialPriceCount: number;
  };
};

export type AiOfferCohortMetrics = {
  totalDecisions: number;
  impressionsOrSent: number;
  claimedCount: number;
  redeemedCount: number;
  conversionRatePercent: number;
  avgOrderValue: number;
  grossRevenue: number;
  totalCogs: number;
  offerCost: number;
  netMargin: number;
};

export type AiOfferScenarioUpliftRow = {
  scenario: AiOfferScenarioId;
  scenarioName: string;
  target: AiOfferCohortMetrics;
  control: AiOfferCohortMetrics;
  incrementalNetMargin: number;
};

export type AiOfferUpliftReport = {
  brandId: number;
  fromDate: string;
  toDate: string;
  todayBudgetUsed: number;
  dailyBudgetCap: number;
  uncostedActiveSkuCount: number;
  target: AiOfferCohortMetrics;
  control: AiOfferCohortMetrics;
  incrementalNetMargin: number;
  byScenario: AiOfferScenarioUpliftRow[];
};

type ApiResponse<T> = { status?: number; data?: T; message?: string };

const BASE = '/admin/ai-offers';

const buildQuery = (params: Record<string, string | number | boolean | undefined | null>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
};

export const getAiOfferConfig = async (
  brandId?: number,
): Promise<ApiResponse<BrandAiOfferConfig>> => {
  return apiClient<ApiResponse<BrandAiOfferConfig>>(
    `${BASE}/config${buildQuery({ brandId })}`,
  );
};

export const upsertAiOfferConfig = async (
  payload: UpsertBrandAiOfferConfigPayload,
): Promise<ApiResponse<BrandAiOfferConfig>> => {
  return apiClient<ApiResponse<BrandAiOfferConfig>>(`${BASE}/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
};

export const getAiOfferBatches = async (
  params?: { brandId?: number; status?: string },
): Promise<ApiResponse<AiOfferBatchSummary[]>> => {
  return apiClient<ApiResponse<AiOfferBatchSummary[]>>(
    `${BASE}/batches${buildQuery({ brandId: params?.brandId, status: params?.status })}`,
  );
};

export const approveAiOfferBatch = async (
  batchId: string,
  brandId?: number,
): Promise<ApiResponse<{ approvedCount: number; skippedBudgetOrExpiredCount: number; pushSentCount: number; alreadyProcessed: boolean }>> => {
  return apiClient<ApiResponse<{ approvedCount: number; skippedBudgetOrExpiredCount: number; pushSentCount: number; alreadyProcessed: boolean }>>(
    `${BASE}/batches/${encodeURIComponent(batchId)}/approve${buildQuery({ brandId })}`,
    { method: 'POST' },
  );
};

export const rejectAiOfferBatch = async (
  batchId: string,
  brandId?: number,
): Promise<ApiResponse<{ batchId: string; rejectedCount: number }>> => {
  return apiClient<ApiResponse<{ batchId: string; rejectedCount: number }>>(
    `${BASE}/batches/${encodeURIComponent(batchId)}/reject${buildQuery({ brandId })}`,
    { method: 'POST' },
  );
};

export const syncBomCogs = async (
  params?: { brandId?: number; overwriteExisting?: boolean },
): Promise<ApiResponse<SyncBomCogsResponse>> => {
  return apiClient<ApiResponse<SyncBomCogsResponse>>(
    `${BASE}/sync-bom-cogs${buildQuery({ brandId: params?.brandId, overwriteExisting: params?.overwriteExisting })}`,
    { method: 'POST' },
  );
};

export const getAiOfferUpliftReport = async (
  params?: { brandId?: number; fromDate?: string; toDate?: string; storeId?: number; scenario?: AiOfferScenarioId },
): Promise<ApiResponse<AiOfferUpliftReport>> => {
  return apiClient<ApiResponse<AiOfferUpliftReport>>(
    `${BASE}/uplift-report${buildQuery(params ?? {})}`,
  );
};

export const triggerAiOfferJobs = async (
  brandId?: number,
): Promise<ApiResponse<unknown>> => {
  return apiClient<ApiResponse<unknown>>(
    `${BASE}/jobs/run${buildQuery({ brandId })}`,
    { method: 'POST' },
  );
};
