export interface BrandCustomerStoreOption {
  id: number;
  name: string;
}

export interface BrandCustomerProductOption {
  id: number;
  name: string;
  categoryName: string;
  price: number;
}

export interface BrandCustomerTierOption {
  id: number;
  tierName: string;
  minSpend: number;
  earnMultiplier: number;
  sortOrder: number;
}

export interface BrandCustomerFilterOptions {
  brandId: number;
  stores: BrandCustomerStoreOption[];
  products: BrandCustomerProductOption[];
  tiers: BrandCustomerTierOption[];
}

export interface BrandCustomerDirectoryItem {
  customerId: number;
  fullName: string;
  phone: string;
  email: string;
  membershipCardCode: string;
  currentTierId?: number | null;
  currentTierName?: string | null;
  isManualTier: boolean;
  lifetimeEligibleSpend: number;
  currentPointsBalance: number;
  brandOrderCount: number;
  brandTotalSpend: number;
  lastOrderAt?: string | null;
  enrolledAt: string;
  activeVoucherCount: number;
}

export interface BrandCustomerDirectoryResponse {
  items: BrandCustomerDirectoryItem[];
  totalCount: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface BrandCustomersQueryParams {
  brandId?: number;
  keyword?: string;
  tierId?: number;
  manualOnly?: boolean;
  minSpend?: number;
  maxSpend?: number;
  minOrders?: number;
  maxOrders?: number;
  storeId?: number;
  productId?: number;
  fromDate?: string;
  toDate?: string;
  inactiveDays?: number;
  sortBy?: 'lastOrderAt' | 'brandTotalSpend' | 'brandOrderCount' | 'enrolledAt' | 'lifetimeEligibleSpend';
  sortDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

export interface BrandCustomerStoreUsage {
  storeId: number;
  storeName: string;
  visitCount: number;
  totalSpend: number;
  sharePercent: number;
  lastVisitAt?: string | null;
}

export interface BrandCustomerProductUsage {
  productId: number;
  productName: string;
  categoryName: string;
  totalQuantity: number;
  orderCount: number;
  totalRevenue: number;
  lastOrderedAt?: string | null;
}

export interface BrandCustomerDetail {
  customerId: number;
  brandId: number;
  fullName: string;
  phone: string;
  email: string;
  membershipCardCode: string;
  enrolledAt: string;
  currentTierId?: number | null;
  currentTierName?: string | null;
  isManualTier: boolean;
  manualTierReason?: string | null;
  manualTierUpdatedAtUtc?: string | null;
  manualTierUpdatedBy?: string | null;
  lifetimeEligibleSpend: number;
  currentPointsBalance: number;
  lifetimePoints: number;
  totalOrders: number;
  totalSpend: number;
  averageOrderValue: number;
  firstOrderAt?: string | null;
  lastOrderAt?: string | null;
  periodOrders: number;
  periodSpend: number;
  activeVoucherCount: number;
  storeBreakdown: BrandCustomerStoreUsage[];
  productBreakdown: BrandCustomerProductUsage[];
}

export interface BrandCustomerOrderItem {
  orderId: number;
  invoiceId: string;
  storeId: number;
  storeName: string;
  checkInDate?: string | null;
  orderStatus: number;
  orderStatusName: string;
  orderType: number;
  orderTypeName: string;
  totalAmount: number;
  finalAmount: number;
  itemCount: number;
  itemsSummary: string;
}

export interface BrandCustomerOrdersResponse {
  items: BrandCustomerOrderItem[];
  totalCount: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface BrandCustomerVoucherItem {
  id: number;
  code: string;
  rewardType: number;
  rewardTypeName: string;
  percentageBasisPoints?: number | null;
  maxDiscountAmount?: number | null;
  amount?: number | null;
  productId?: number | null;
  productName?: string | null;
  quantity?: number | null;
  minOrderAmount?: number | null;
  sourceSystem: string;
  note?: string | null;
  status: number;
  effectiveStatus: 'available' | 'scheduled' | 'used' | 'expired' | string;
  issuedAt: string;
  startsAt?: string | null;
  expiresAt?: string | null;
  usedAt?: string | null;
  orderId?: number | null;
}

export interface BrandCustomerVouchersResponse {
  items: BrandCustomerVoucherItem[];
  totalCount: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface BrandCustomerTierHistoryItem {
  id: number;
  fromTierId?: number | null;
  fromTierName?: string | null;
  toTierId?: number | null;
  toTierName?: string | null;
  sourceEventKey: string;
  sourceLabel: string;
  sourceOrderId?: number | null;
  isBaseline: boolean;
  note?: string | null;
  actor?: string | null;
  effectiveAtUtc: string;
}

export interface SetBrandCustomerTierPayload {
  brandId?: number;
  mode: 'Manual' | 'Auto';
  tierId?: number | null;
  grantTierBenefits: boolean;
  reason?: string;
}

export interface SetBrandCustomerTierResponse {
  customerId: number;
  brandId: number;
  previousTierId?: number | null;
  currentTierId?: number | null;
  currentTierName?: string | null;
  isManualTier: boolean;
  manualTierReason?: string | null;
  manualTierUpdatedAtUtc?: string | null;
  manualTierUpdatedBy?: string | null;
  tierChanged: boolean;
  benefitsStagedCount: number;
  benefitsWarning?: string | null;
}

export interface SingleVoucherFormState {
  rewardType: 1 | 2 | 4;
  discountPercent?: number | null;
  maxDiscountAmount?: number | null;
  amount?: number | null;
  productId?: number | null;
  quantity?: number | null;
  minOrderAmount?: number | null;
  validityDays?: number | null;
  code?: string;
  note?: string;
}

const FORBIDDEN_CODE_REGEX = /[\s/\\?#&%]/;

export function buildBrandCustomersQueryString(params: BrandCustomersQueryParams): string {
  const query = new URLSearchParams();
  if (params.brandId && params.brandId > 0) query.append('brandId', String(params.brandId));
  if (params.keyword?.trim()) query.append('keyword', params.keyword.trim());
  if (params.tierId && params.tierId > 0) query.append('tierId', String(params.tierId));
  if (params.manualOnly) query.append('manualOnly', 'true');
  if (params.minSpend !== undefined && params.minSpend !== null && !Number.isNaN(params.minSpend)) {
    query.append('minSpend', String(params.minSpend));
  }
  if (params.maxSpend !== undefined && params.maxSpend !== null && !Number.isNaN(params.maxSpend)) {
    query.append('maxSpend', String(params.maxSpend));
  }
  if (params.minOrders !== undefined && params.minOrders !== null && !Number.isNaN(params.minOrders)) {
    query.append('minOrders', String(params.minOrders));
  }
  if (params.maxOrders !== undefined && params.maxOrders !== null && !Number.isNaN(params.maxOrders)) {
    query.append('maxOrders', String(params.maxOrders));
  }
  if (params.storeId && params.storeId > 0) query.append('storeId', String(params.storeId));
  if (params.productId && params.productId > 0) query.append('productId', String(params.productId));
  if (params.fromDate?.trim()) query.append('fromDate', params.fromDate.trim());
  if (params.toDate?.trim()) query.append('toDate', params.toDate.trim());
  if (params.inactiveDays && params.inactiveDays > 0) query.append('inactiveDays', String(params.inactiveDays));
  if (params.sortBy) query.append('sortBy', params.sortBy);
  if (params.sortDir) query.append('sortDir', params.sortDir);
  if (params.page && params.page > 0) query.append('page', String(params.page));
  if (params.size && params.size > 0) query.append('size', String(params.size));
  return query.toString();
}

export function validateSingleVoucherForm(form: SingleVoucherFormState): string | null {
  const validity = form.validityDays;
  if (validity === undefined || validity === null || !Number.isInteger(validity) || validity < 1 || validity > 365) {
    return 'Thời hạn hiệu lực phải từ 1 đến 365 ngày.';
  }

  if (form.minOrderAmount !== undefined && form.minOrderAmount !== null && form.minOrderAmount < 0) {
    return 'Đơn tối thiểu không được âm.';
  }

  if (form.rewardType === 1) {
    const pct = Number(form.discountPercent ?? 0);
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
      return 'Phần trăm giảm phải từ 1% đến 100%.';
    }
    if (form.maxDiscountAmount !== undefined && form.maxDiscountAmount !== null && form.maxDiscountAmount < 0) {
      return 'Giảm tối đa không được âm.';
    }
  } else if (form.rewardType === 2) {
    const amt = Number(form.amount ?? 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      return 'Số tiền giảm phải lớn hơn 0₫.';
    }
  } else if (form.rewardType === 4) {
    if (!form.productId || form.productId <= 0) {
      return 'Vui lòng chọn sản phẩm tặng thuộc thương hiệu.';
    }
    if (
      form.quantity === undefined ||
      form.quantity === null ||
      !Number.isInteger(form.quantity) ||
      form.quantity < 1 ||
      form.quantity > 10
    ) {
      return 'Số lượng ly tặng phải từ 1 đến 10.';
    }
  } else {
    return 'Loại ưu đãi không hợp lệ.';
  }

  const trimmedCode = (form.code ?? '').trim();
  if (trimmedCode.length > 100) {
    return 'Mã voucher tối đa 100 ký tự.';
  }
  if (trimmedCode.length > 0 && FORBIDDEN_CODE_REGEX.test(trimmedCode)) {
    return 'Mã voucher không được chứa khoảng trắng hoặc ký tự đặc biệt (/, \\, ?, #, &, %).';
  }

  if ((form.note ?? '').trim().length > 500) {
    return 'Ghi chú tối đa 500 ký tự.';
  }

  return null;
}

export function formatVndCurrency(value: number | null | undefined): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(safe))}₫`;
}

export function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatVnDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function buildCustomerDetailHref(
  customerId: number,
  isAdmin: boolean,
  selectedBrandId?: number | null,
): string {
  if (isAdmin && selectedBrandId && selectedBrandId > 0) {
    return `/customers/${customerId}?brandId=${selectedBrandId}`;
  }
  return `/customers/${customerId}`;
}

export function buildCustomersListHref(
  isAdmin: boolean,
  selectedBrandId?: number | null,
): string {
  if (isAdmin && selectedBrandId && selectedBrandId > 0) {
    return `/customers?brandId=${selectedBrandId}`;
  }
  return '/customers';
}

export function mapCustomersToExcelRows(items: BrandCustomerDirectoryItem[]): Array<Record<string, string | number>> {
  return items.map((item) => ({
    'Mã KH': item.customerId,
    'Họ tên': item.fullName || '—',
    'Số điện thoại': item.phone || '—',
    Email: item.email || '—',
    'Mã thẻ': item.membershipCardCode || '—',
    'Hạng thành viên': item.currentTierName
      ? `${item.currentTierName}${item.isManualTier ? ' (Thủ công)' : ''}`
      : 'Chưa xếp hạng',
    'Chi tiêu tích lũy (VND)': Math.round(item.lifetimeEligibleSpend),
    'Chi tiêu tại Brand (VND)': Math.round(item.brandTotalSpend),
    'Số đơn tại Brand': item.brandOrderCount,
    'Điểm hiện tại': Math.round(item.currentPointsBalance),
    'Voucher khả dụng': item.activeVoucherCount,
    'Lần mua gần nhất': formatVnDateTime(item.lastOrderAt),
    'Ngày tham gia': formatVnDate(item.enrolledAt),
  }));
}

export function mapCustomer360ToExcelSheets(
  detail: BrandCustomerDetail,
): Array<{ name: string; rows: Array<Record<string, string | number>> }> {
  return [
    {
      name: 'Tổng quan',
      rows: [
        { 'Thông tin': 'Họ tên', 'Giá trị': detail.fullName || '—' },
        { 'Thông tin': 'Số điện thoại', 'Giá trị': detail.phone || '—' },
        { 'Thông tin': 'Email', 'Giá trị': detail.email || '—' },
        { 'Thông tin': 'Mã thẻ thành viên', 'Giá trị': detail.membershipCardCode || '—' },
        {
          'Thông tin': 'Hạng thành viên',
          'Giá trị': detail.currentTierName
            ? `${detail.currentTierName}${detail.isManualTier ? ' (Nâng thủ công)' : ' (Tự động)'}`
            : 'Chưa xếp hạng',
        },
        { 'Thông tin': 'Lý do nâng thủ công', 'Giá trị': detail.manualTierReason || '—' },
        { 'Thông tin': 'Chi tiêu tích lũy (VND)', 'Giá trị': Math.round(detail.lifetimeEligibleSpend) },
        { 'Thông tin': 'Tổng chi tiêu tại Brand (VND)', 'Giá trị': Math.round(detail.totalSpend) },
        { 'Thông tin': 'Tổng số đơn tại Brand', 'Giá trị': detail.totalOrders },
        { 'Thông tin': 'Giá trị TB/đơn (VND)', 'Giá trị': Math.round(detail.averageOrderValue) },
        { 'Thông tin': 'Điểm hiện tại', 'Giá trị': Math.round(detail.currentPointsBalance) },
        { 'Thông tin': 'Voucher khả dụng', 'Giá trị': detail.activeVoucherCount },
        { 'Thông tin': 'Lần mua gần nhất', 'Giá trị': formatVnDateTime(detail.lastOrderAt) },
      ],
    },
    {
      name: 'Theo cửa hàng',
      rows:
        detail.storeBreakdown.length > 0
          ? detail.storeBreakdown.map((s) => ({
              'Cửa hàng': s.storeName,
              'Số lần mua': s.visitCount,
              'Tổng chi tiêu (VND)': Math.round(s.totalSpend),
              'Tỷ trọng (%)': s.sharePercent,
              'Lần ghé gần nhất': formatVnDateTime(s.lastVisitAt),
            }))
          : [{ 'Ghi chú': 'Chưa có dữ liệu ghé cửa hàng trong khoảng thời gian đã chọn' }],
    },
    {
      name: 'Theo sản phẩm',
      rows:
        detail.productBreakdown.length > 0
          ? detail.productBreakdown.map((p) => ({
              'Món đã gọi': p.productName,
              'Danh mục': p.categoryName || '—',
              'Tổng số ly/món': p.totalQuantity,
              'Số đơn có món': p.orderCount,
              'Doanh thu (VND)': Math.round(p.totalRevenue),
              'Lần gọi gần nhất': formatVnDateTime(p.lastOrderedAt),
            }))
          : [{ 'Ghi chú': 'Chưa có dữ liệu sản phẩm trong khoảng thời gian đã chọn' }],
    },
  ];
}
