import { apiClient } from './apiClient';

// ── Types ────────────────────────────────────────────────────────

export interface SalesRevenueSection {
  totalAmountBeforeDiscount: number;
  promotionDiscount: number;
  salesDiscount: number;
  totalDiscount: number;
  actualRevenue: number;
  cardTopUpRevenue?: number;
  cardTopUpInvoices?: number;
}

export interface InvoiceCountSection {
  total: number;
  atStore: number;
  takeAway: number;
  delivery: number;
}

export interface PaymentMethodRevenue {
  paymentType: number;
  paymentTypeName: string;
  amount: number;
  transactionCount: number;
  isMember?: boolean;
}

export interface CardSettlementSection {
  salesCashAmount: number;
  topUpCashAmount: number;
  topUpNonCashAmount: number;
  topUpUnclassifiedAmount?: number;
  topUpUnclassifiedInvoices?: number;
  topUpTotalAmount: number;
  memberCreditSpentAmount: number;
  totalCashToRemit: number;
}

export interface PeriodComparisonSection {
  mode: string;
  previousFromDate: string;
  previousToDate: string;
  previousRevenue: number;
  previousInvoiceCount: number;
  previousItemCount: number;
  revenueGrowthRate: number;
  invoiceGrowthRate: number;
  itemGrowthRate: number;
}

export interface TrendBucket {
  bucketStart: string;
  label: string;
  invoiceCount: number;
  revenue: number;
  itemCount: number;
}

export interface TrendSection {
  granularity: 'Day' | 'Week' | 'Month' | 'Year' | string;
  buckets: TrendBucket[];
}

export interface DistrictRevenueItem {
  district: string;
  storeCount: number;
  invoiceCount: number;
  revenue: number;
  sharePercent: number;
}

export type TrendGranularity = 'Day' | 'Week' | 'Month' | 'Year' | 'None';

export interface SalesDashboardData {
  /** Present when the API supports separating Grab and Shopee orders. */
  platformRevenue?: PlatformRevenueSection;
  revenue: SalesRevenueSection;
  invoices: InvoiceCountSection;
  paymentMethodRevenues: PaymentMethodRevenue[];
  cardSettlement?: CardSettlementSection | null;
  comparison?: PeriodComparisonSection | null;
  trend?: TrendSection | null;
  districtRevenues?: DistrictRevenueItem[] | null;
}

export interface PlatformSalesSection {
  revenue: SalesRevenueSection;
  invoices: InvoiceCountSection;
  paymentMethodRevenues: PaymentMethodRevenue[];
}

export interface PlatformRevenueSection {
  grab: PlatformSalesSection;
  shopee: PlatformSalesSection;
}

export interface TopStoreRevenueItem {
  storeId: number;
  storeName: string;
  districtName: string;
  totalProducts: number;
  salesInvoices: number;
  averageBill: number;
  revenueBeforeDiscount: number;
  discount: number;
  revenueAfterDiscount: number;
  grabInvoices: number;
  grabRevenue: number;
  shopeeInvoices: number;
  shopeeRevenue: number;
  cardTopUpInvoices: number;
  cardTopUpRevenue: number;
}

export interface StorePaymentMethodItem {
  storeId: number;
  storeName: string;
  paymentMethodRevenues: PaymentMethodRevenue[];
  salesCashAmount?: number;
  topUpCashAmount?: number;
  topUpNonCashAmount?: number;
  topUpUnclassifiedAmount?: number;
  topUpTotalAmount?: number;
  memberCreditSpentAmount?: number;
  totalCashToRemit?: number;
}

// ── BC#2 Orders Report ───────────────────────────────────────────

export interface HourlyRevenueItem {
  hour: number;
  invoiceCount: number;
  revenue: number;
  itemCount: number;
}

export interface DailyRevenueItem {
  date: string;
  invoiceCount: number;
  revenue: number;
  itemCount: number;
}

export interface ShiftRevenueItem {
  shiftCode: string;
  shiftName: string;
  invoiceCount: number;
  revenue: number;
  itemCount: number;
}

export interface OrdersReportData {
  totalInvoices: number;
  totalRevenue: number;
  totalItems: number;
  averageOrderValue: number;
  averageItemsPerOrder: number;
  cancelledOrders: number;
  preCancelledOrders: number;
  cancelRate: number;
  hourlyDistribution: HourlyRevenueItem[];
  shiftDistribution?: ShiftRevenueItem[];
  dailyTrend: DailyRevenueItem[];
}

// ── BC#3 Products Report ─────────────────────────────────────────

export interface ProductSalesItem {
  productId: number;
  productName: string;
  productCode: string;
  categoryName: string;
  generalProductId?: number | null;
  quantity: number;
  revenue: number;
  revenueShare: number;
}

export interface ProductSalesGroupItem {
  parentProductId: number;
  parentProductName: string;
  parentProductCode: string;
  categoryName: string;
  quantity: number;
  revenue: number;
  revenueShare: number;
  childProducts: ProductSalesItem[];
}

export interface CategoryRevenueItem {
  categoryId: number;
  categoryName: string;
  quantity: number;
  revenue: number;
  skuCount: number;
  revenueShare: number;
}

export interface ProductsReportData {
  productsByParent: ProductSalesGroupItem[];
  topSellingProducts: ProductSalesItem[];
  slowMovingProducts: ProductSalesItem[];
  categoryRevenues: CategoryRevenueItem[];
  grandTotalRevenue: number;
  grandTotalQuantity: number;
}

// ── BC#5 Operations Report ───────────────────────────────────────

export interface ShiftPerformanceItem {
  shiftCode: string;
  shiftName: string;
  invoiceCount: number;
  itemCount: number;
  revenue: number;
  averageOrderValue: number;
  averageProcessingMinutes: number;
  sharePercent: number;
}

export interface StoreOperationItem {
  storeId: number;
  storeName: string;
  invoiceCount: number;
  itemCount: number;
  revenue: number;
  averageOrderValue: number;
  averageInvoicesPerHour: number;
  averageProcessingMinutes: number;
  peakHour: number;
  shiftPerformance?: ShiftPerformanceItem[];
}

export interface OperationsReportData {
  totalDaysInRange: number;
  averageInvoicesPerHour: number;
  averageItemsPerHour: number;
  averageProcessingMinutes: number;
  peakHour: number;
  peakHourInvoices: number;
  shiftPerformance: ShiftPerformanceItem[];
  storePerformance: StoreOperationItem[];
}

// ── BC#6 Customer & Marketing Report ─────────────────────────────

export interface ChannelRevenueItem {
  channelCode: number;
  channelName: string;
  invoiceCount: number;
  revenue: number;
  sharePercent: number;
}

export interface PromotionProductItem {
  productId: number;
  productName: string;
  quantity: number;
  revenue: number;
}

export interface PromotionEffectivenessItem {
  promotionId: number;
  promotionCode: string;
  promotionName: string;
  ordersApplied: number;
  totalDiscountAmount: number;
  attributedRevenue: number;
  averageDiscountPerOrder: number;
  topProducts: PromotionProductItem[];
}

export interface CustomerMarketingReportData {
  totalCustomersInPeriod: number;
  newCustomers: number;
  returningCustomers: number;
  returningRate: number;
  averageOrdersPerCustomer: number;
  walkInOrders: number;
  registeredCustomerRevenue: number;
  channelRevenues: ChannelRevenueItem[];
  topPromotions: PromotionEffectivenessItem[];
  marketingCostTotal: number;
  marketingToRevenueRatio: number;
  costBreakdown: MarketingCostBreakdownItem[];
}

export interface MarketingCostBreakdownItem {
  categoryId: number;
  categoryName: string;
  costCount: number;
  total: number;
  isMarketing: boolean;
}

export interface ProfitDataQuality {
  totalProductsWithSales: number;
  productsMissingCogs: number;
  revenueMissingCogs: number;
  missingCogsRevenueShare: number;
}

export interface StoreProfitItem {
  storeId: number;
  storeName: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
}

export interface ProductProfitItem {
  productId: number;
  productName: string;
  productCode: string;
  categoryName: string;
  quantity: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  missingCogs: boolean;
}

export interface CategoryProfitItem {
  categoryName: string;
  quantity: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
}

export interface ProfitBlockData {
  revenueLabel: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  operatingCostTotal: number;
  netProfit: number;
  netMargin: number;
  operatingCosts: CostCategoryBreakdownItem[];
  storeProfits: StoreProfitItem[];
}

export interface ProfitReportData {
  grossSales: number;
  totalDiscount: number;
  netSales: number;
  thuan: ProfitBlockData;
  sauGiam: ProfitBlockData;
  topProfitableProducts: ProductProfitItem[];
  lowestMarginProducts: ProductProfitItem[];
  categoryProfits: CategoryProfitItem[];
  dataQuality: ProfitDataQuality;
}

export interface CostCategoryBreakdownItem {
  categoryId: number;
  categoryName: string;
  costCount: number;
  total: number;
  sharePercent: number;
  isMarketing: boolean;
}

export type ComparisonMode = 'Auto' | 'DoD' | 'WoW' | 'MoM' | 'YoY';

export interface StoreProfitForecastItem {
  storeId: number;
  storeName: string;
  monthToDateNetSales: number;
  avgSalesPerDay: number;
  monthToDateCogs: number;
  monthToDateOperatingCost: number;
  profitToDate: number;
  cogsRatioPercent: number;
  projectedMonthlySales: number;
  projectedWeeklySales: number;
  projectedMaterialCost: number;
  projectedOperatingCost: number;
  projectedCostMonthly: number;
  projectedProfitMonthly: number;
  projectedProfitWeekly: number;
}

export interface ProfitForecastData {
  // Mốc thời gian (luôn là tháng hiện tại)
  monthStart: string;
  asOfDate: string;
  elapsedDays: number;
  daysInMonth: number;
  // Thực tế (đầu tháng → hiện tại)
  monthToDateNetSales: number;
  avgSalesPerDay: number;
  monthToDateCogs: number;
  monthToDateOperatingCost: number;
  profitToDate: number;
  cogsRatioPercent: number;
  // Dự kiến cuối tháng
  projectedMonthlySales: number;
  projectedWeeklySales: number;
  materialCostRate: number;
  projectedMaterialCost: number;
  projectedOperatingCost: number;
  projectedCostMonthly: number;
  projectedProfitMonthly: number;
  projectedProfitWeekly: number;
  costBreakdown: CostCategoryBreakdownItem[];
  storeForecasts?: StoreProfitForecastItem[];
}

// ── API ──────────────────────────────────────────────────────────

const buildScopedQuery = (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  extra?: Record<string, string | number | undefined>,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params.append(k, v.toString());
      }
    });
  }
  return params.toString();
};

const appendStoreIds = (params: URLSearchParams, storeIds?: number[] | null) => {
  if (storeIds && storeIds.length > 0) {
    storeIds.forEach((id) => params.append('storeIds', id.toString()));
  }
};

export const getSalesDashboard = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  comparisonMode?: ComparisonMode,
  trendGranularity?: TrendGranularity,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (comparisonMode) params.append('comparisonMode', comparisonMode);
  if (trendGranularity) params.append('trendGranularity', trendGranularity);
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard?${params.toString()}`);
};

export const getTopStoreRevenues = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  appendStoreIds(params, storeIds);
  const response = await apiClient(`/orders/dashboard/top-store-revenues?${params.toString()}`);
  if (Array.isArray(response?.data) && response.data.some((row: TopStoreRevenueItem) =>
    !['grabInvoices', 'grabRevenue', 'shopeeInvoices', 'shopeeRevenue'].every(
      key => typeof row[key as keyof TopStoreRevenueItem] === 'number' && Number.isFinite(row[key as keyof TopStoreRevenueItem]),
    ))) {
    throw new Error('Dữ liệu báo cáo chưa có Grab/Shopee. Cần cập nhật API báo cáo.');
  }
  return response;
};

export const getStorePaymentMethods = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/store-payment-methods?${params.toString()}`);
};

export const getOrdersReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/orders-report?${params.toString()}`);
};

export const getProductsReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  top: number = 20,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (top) params.append('top', top.toString());
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/products-report?${params.toString()}`);
};

export const getOperationsReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (storeIds && storeIds.length > 0) {
    storeIds.forEach((id) => params.append('storeIds', id.toString()));
  }
  return await apiClient(`/orders/dashboard/operations-report?${params.toString()}`);
};

export const getCustomerMarketingReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  topPromotions: number = 10,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (topPromotions) params.append('topPromotions', topPromotions.toString());
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/customer-marketing-report?${params.toString()}`);
};

export const getProfitReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  top: number = 20,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (top) params.append('top', top.toString());
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/profit-report?${params.toString()}`);
};

export const getProfitForecast = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/profit-forecast?${params.toString()}`);
};

// ── Daily operations report ──────────────────────────────────────

export interface DailyPaymentTypeColumn {
  paymentTypeId: number;
  name: string;
  total: number;
}

export interface DailyOperationRow {
  date: string;
  dayOfWeek: number;
  dayLabel: string;
  slot6To10: number;
  slot10To14: number;
  slot14To18: number;
  slot18To22: number;
  /** Aligned with DailyOperationsReportData.paymentTypes order. */
  paymentAmounts: number[];
  discount: number;
  netSales: number;
  billCount: number;
  averageBill: number;
}

export interface DailyOperationsReportData {
  fromDate: string;
  toDate: string;
  grossSales: number;
  totalDiscount: number;
  netSales: number;
  totalBills: number;
  averageBill: number;
  profitToDate: number;
  projectedMonthlyProfit: number;
  slot6To10: number;
  slot10To14: number;
  slot14To18: number;
  slot18To22: number;
  paymentTypes: DailyPaymentTypeColumn[];
  rows: DailyOperationRow[];
}

export const getDailyOperationsReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/daily-operations-report?${params.toString()}`);
};

// ── Weekly 9-weeks breakdown ──────────────────────────────────────

export interface WeekHeader {
  weekKey: string;
  label: string;
  startDate: string;
  endDate: string;
}

export interface StoreWeeklyRow {
  storeId: number;
  storeName: string;
  revenueByWeek: number[];
  invoiceCountByWeek: number[];
  itemQuantityByWeek: number[];
  avgBillByWeek: number[];
}

export interface WeeklyTotalsRow {
  revenueByWeek: number[];
  invoiceCountByWeek: number[];
  itemQuantityByWeek: number[];
  avgBillByWeek: number[];
}

export interface WeeklyBreakdownData {
  weeks: WeekHeader[];
  stores: StoreWeeklyRow[];
  totals: WeeklyTotalsRow;
}

export const getWeeklyBreakdown = async (
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (storeIds && storeIds.length > 0) {
    storeIds.forEach((id) => params.append('storeIds', id.toString()));
  }
  return await apiClient(`/orders/dashboard/weekly-breakdown?${params.toString()}`);
};

// ===================== Top-Up Report =====================

export interface TopUpDailyTrendItem {
  date: string;
  revenue: number;
  invoices: number;
}

export interface TopUpStoreItem {
  storeId: number;
  storeName: string;
  districtName?: string | null;
  revenue: number;
  invoices: number;
  sharePercent: number;
  salesCashAmount?: number;
  salesNonCashAmount?: number;
  salesMemberCreditAmount?: number;
  topUpCashAmount?: number;
  topUpNonCashAmount?: number;
  topUpUnclassifiedAmount?: number;
  topUpCashInvoices?: number;
  topUpNonCashInvoices?: number;
  topUpUnclassifiedInvoices?: number;
  totalCashToRemit?: number;
  netSettlementDelta?: number;
}

export interface TopUpReportData {
  totalTopUpRevenue: number;
  totalTopUpInvoices: number;
  averageTopUpValue: number;
  totalTopUpCashRevenue?: number;
  totalTopUpNonCashRevenue?: number;
  totalTopUpUnclassifiedRevenue?: number;
  totalTopUpCashInvoices?: number;
  totalTopUpNonCashInvoices?: number;
  totalTopUpUnclassifiedInvoices?: number;
  totalSalesCashRevenue?: number;
  totalSalesNonCashRevenue?: number;
  totalMemberCreditSpent?: number;
  totalCashToRemit?: number;
  netPeriodSettlementDelta?: number;
  currentSystemLiabilityBalance?: number | null;
  dailyTrend: TopUpDailyTrendItem[];
  storeBreakdown: TopUpStoreItem[];
}

export const getTopUpReport = async (
  storeId?: number | null,
  brandId?: number | null,
  fromDate?: string,
  toDate?: string,
  storeIds?: number[] | null,
) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (brandId) params.append('brandId', brandId.toString());
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  appendStoreIds(params, storeIds);
  return await apiClient(`/orders/dashboard/top-up-report?${params.toString()}`);
};


// ===================== Member Card Ledger =====================

export type MemberCardLedgerCategory = 'all' | 'topup' | 'spend' | 'topup_cancel' | 'order_refund';

export interface MemberCardLedgerQueryParams {
  storeId?: number | null;
  storeIds?: number[] | null;
  brandId?: number | null;
  fromDate?: string;
  toDate?: string;
  cardCode?: string;
  search?: string;
  category?: MemberCardLedgerCategory;
  page?: number;
  pageSize?: number;
}

export interface MemberCardLedgerSummary {
  totalCount: number;
  totalTopUpAmount: number;
  totalSpendAmount: number;
  totalTopUpCancelAmount: number;
  totalOrderRefundAmount: number;
  matchedCardCode?: string | null;
  matchedCustomerName?: string | null;
  matchedCustomerPhone?: string | null;
  matchedCardCurrentBalance?: number | null;
}

export interface MemberCardLedgerItem {
  transactionId: number;
  date: string;
  transactionCode?: string | null;
  category: string;
  transactionType: number;
  isIncreaseTransaction: boolean;
  amount: number;
  signedAmount: number;
  storeId: number;
  storeName: string;
  cardCode?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  accountCurrentBalance?: number | null;
  notes?: string | null;
}

export interface MemberCardLedgerData {
  summary: MemberCardLedgerSummary;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: MemberCardLedgerItem[];
}

export const getMemberCardLedger = async (query: MemberCardLedgerQueryParams) => {
  const params = new URLSearchParams();
  if (query.storeId) params.append('storeId', query.storeId.toString());
  if (query.brandId) params.append('brandId', query.brandId.toString());
  if (query.fromDate) params.append('fromDate', query.fromDate);
  if (query.toDate) params.append('toDate', query.toDate);
  if (query.cardCode?.trim()) params.append('cardCode', query.cardCode.trim());
  if (query.search?.trim()) params.append('search', query.search.trim());
  if (query.category && query.category !== 'all') params.append('category', query.category);
  if (query.page) params.append('page', query.page.toString());
  if (query.pageSize) params.append('pageSize', query.pageSize.toString());
  appendStoreIds(params, query.storeIds);
  return await apiClient(`/orders/dashboard/member-card-ledger?${params.toString()}`);
};

// ── Operations Hub ──────────────────────────────────────────────────

export interface StoreKpiPilotData {
  storeId: number;
  storeName: string;
  workDate: string;
  orderCount: number;
  confirmedHours: number;
  ordersPerHour: number | null;
  incompleteShiftsCount: number;
  completeness: 'Full' | 'DataIncomplete' | 'Unavailable';
  reasonCode: string | null;
  evidenceRefs: string[];
  sourceAsOf: string;
}

export const getOperationsHubKpiPilot = async (storeId?: number, workDate?: string): Promise<{ data: StoreKpiPilotData }> => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (workDate) params.append('workDate', workDate);
  return await apiClient(`/operations-hub/kpi-pilot?${params.toString()}`);
};

export const getOperationsHubBrief = async (storeId?: number, period?: string) => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (period) params.append('period', period);
  return await apiClient(`/operations-hub/brief?${params.toString()}`);
};

export interface OperationsHubFinding {
  findingId: string;
  brandId?: number;
  storeId: number;
  storeName: string;
  period: string;
  metricCode: string;
  amount: number;
  unit: string;
  completeness: 'Full' | 'DataIncomplete' | 'Unavailable';
  reasonCode?: string;
  sourceAsOf: string;
  evidenceRefs: string[];
  status: 'New' | 'Verifying' | 'Explained' | 'Closed';
}

export interface OperationsHubEvidenceLine {
  itemCode: string;
  itemName: string;
  bookQuantity: number;
  actualQuantity: number;
  varianceQuantity: number;
  unitPrice: number;
  varianceAmount: number;
  note?: string;
}

export interface OperationsHubEvidence {
  evidenceId: string;
  findingId: string;
  sourceSystem: string;
  documentType: string;
  sourceDocumentId: string;
  documentNumber: string;
  timestamp: string;
  summary: string;
  lines: OperationsHubEvidenceLine[];
}

export const getOperationsHubFindings = async (
  storeId?: number,
  period?: string,
  metricType?: string
): Promise<{ data: OperationsHubFinding[] }> => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (period) params.append('period', period);
  if (metricType) params.append('metricType', metricType);
  return await apiClient(`/operations-hub/findings?${params.toString()}`);
};

export const getOperationsHubEvidence = async (
  findingId: string,
  onlyDiscrepancies: boolean = true,
  itemCode?: string
): Promise<{ data: OperationsHubEvidence }> => {
  const params = new URLSearchParams();
  params.append('onlyDiscrepancies', onlyDiscrepancies.toString());
  if (itemCode) params.append('itemCode', itemCode);
  return await apiClient(`/operations-hub/findings/${encodeURIComponent(findingId)}/evidence?${params.toString()}`);
};

export interface ReviewFindingPayload {
  status: 'New' | 'Verifying' | 'Explained' | 'Closed';
  explanationNote?: string;
  evidenceRef?: string;
  expectedVersion: number;
}

export const reviewOperationsHubFinding = async (findingId: string, payload: ReviewFindingPayload) => {
  return await apiClient(`/operations-hub/findings/${encodeURIComponent(findingId)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
  });
};

export interface AskHermesChatPayload {
  question: string;
  storeId?: number;
  brandId?: number;
  period?: string;
  findingId?: string;
  sessionId?: string;
}

export interface HermesChatMetrics {
  totalOrders?: number;
  totalRevenue?: number;
  totalReceipts?: number;
  totalUsageOrders?: number;
  totalIncompleteShifts?: number;
  recommendedMorningStaff?: number;
  recommendedEveningStaff?: number;
  storesCount?: number;
  targetStoreName?: string;
}

export interface HermesChatResponseData {
  question: string;
  answer: string;
  intent?: string;
  suggestedQuestions?: string[];
  metrics?: HermesChatMetrics;
  findingId?: string;
  storeId?: number;
  brandId?: number;
  timestamp: string;
}

export const askHermesOperationsHub = async (
  payload: AskHermesChatPayload
): Promise<{ data: HermesChatResponseData }> => {
  return await apiClient('/operations-hub/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
  });
};

export interface AssistantFeedbackPayload {
  messageId: string;
  question: string;
  isPositive: boolean;
  feedbackNote?: string;
}

export const submitAssistantFeedback = async (payload: AssistantFeedbackPayload) => {
  return await apiClient('/operations-hub/chat/feedback', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
  });
};

export interface WorkforceEmployeeAssignment {
  registrationId: number;
  employeeId: number;
  employeeName: string;
  role: string;
  reason: string;
}

export interface WorkforceSlotDraftItem {
  workDate: string;
  slotLabel: string;
  startTime: string;
  endTime: string;
  requiredStaff: number;
  allocatedStaffCount: number;
  shortfall: number;
  isUnderstaffed: boolean;
  assignedEmployees: WorkforceEmployeeAssignment[];
}

export interface WorkforceUnassignedItem {
  registrationId: number;
  employeeId: number;
  employeeName: string;
  workDate: string;
  requestedTime: string;
  reason: string;
}

export interface WorkforceScheduleDraftData {
  storeId: number;
  storeName: string;
  dateFrom: string;
  dateTo: string;
  totalRegistrations: number;
  proposedApprovedCount: number;
  proposedRejectedCount: number;
  totalUnderstaffedSlots: number;
  summaryMessage: string;
  slots: WorkforceSlotDraftItem[];
  unassigned: WorkforceUnassignedItem[];
  warnings: string[];
}

export const getOperationsHubScheduleDraft = async (
  storeId?: number,
  dateFrom?: string,
  dateTo?: string
): Promise<{ data: WorkforceScheduleDraftData }> => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  if (dateFrom) params.append('dateFrom', dateFrom);
  if (dateTo) params.append('dateTo', dateTo);
  return await apiClient(`/operations-hub/workforce/schedule-draft?${params.toString()}`);
};

export interface CustomerRetentionItem {
  customerId: number;
  customerName: string;
  phoneMasked: string;
  lastOrderDate: string;
  daysSinceLastOrder: number;
  hasMarketingConsent: boolean;
  assignedGroup: 'Target' | 'Control' | 'Excluded_NoConsent';
}

export interface CustomerRetentionCohortData {
  brandId?: number;
  storeId?: number;
  storeName: string;
  inactivityDays: number;
  asOfDate: string;
  totalInactiveCustomers: number;
  excludedNoConsentCount: number;
  eligibleForMarketingCount: number;
  targetGroupCount: number;
  controlGroupCount: number;
  proposedVoucherDiscount: number;
  maxCampaignBudget: number;
  measurementWindowDays: number;
  summaryMessage: string;
  sampleCustomers: CustomerRetentionItem[];
}

export const getCustomerRetentionCohort = async (
  storeId?: number,
  inactivityDays: number = 21,
  asOfDate?: string
): Promise<{ data: CustomerRetentionCohortData }> => {
  const params = new URLSearchParams();
  if (storeId) params.append('storeId', storeId.toString());
  params.append('inactivityDays', inactivityDays.toString());
  if (asOfDate) params.append('asOfDate', asOfDate);
  return await apiClient(`/operations-hub/crm/retention-cohort?${params.toString()}`);
};







