import { api } from './apiClient';
import {
  buildBrandCustomersQueryString,
  type BrandCustomerDetail,
  type BrandCustomerDirectoryResponse,
  type BrandCustomerFilterOptions,
  type BrandCustomerOrdersResponse,
  type BrandCustomersQueryParams,
  type BrandCustomerTierHistoryItem,
  type BrandCustomerVouchersResponse,
  type SetBrandCustomerTierPayload,
  type SetBrandCustomerTierResponse,
} from './brandCustomerContracts';

export * from './brandCustomerContracts';

interface ApiEnvelope<T> {
  status?: number;
  message?: string;
  data?: T;
}

function unwrap<T>(res: ApiEnvelope<T> | T): T {
  if (res && typeof res === 'object' && 'data' in res && (res as ApiEnvelope<T>).data !== undefined) {
    return (res as ApiEnvelope<T>).data as T;
  }
  return res as T;
}

export const getBrandCustomerFilterOptions = async (brandId?: number): Promise<BrandCustomerFilterOptions> => {
  const qs = brandId && brandId > 0 ? `?brandId=${brandId}` : '';
  const res = await api.get(`/brand/customers/filter-options${qs}`);
  return unwrap<BrandCustomerFilterOptions>(res);
};

export const getBrandCustomers = async (
  params: BrandCustomersQueryParams = {},
  options?: { skipLoading?: boolean },
): Promise<BrandCustomerDirectoryResponse> => {
  const qs = buildBrandCustomersQueryString(params);
  const res = await api.get(`/brand/customers${qs ? `?${qs}` : ''}`, options);
  return unwrap<BrandCustomerDirectoryResponse>(res);
};

export const getBrandCustomerDetail = async (
  customerId: number,
  params: { brandId?: number; fromDate?: string; toDate?: string } = {},
): Promise<BrandCustomerDetail> => {
  const query = new URLSearchParams();
  if (params.brandId && params.brandId > 0) query.append('brandId', String(params.brandId));
  if (params.fromDate?.trim()) query.append('fromDate', params.fromDate.trim());
  if (params.toDate?.trim()) query.append('toDate', params.toDate.trim());
  const qs = query.toString();
  const res = await api.get(`/brand/customers/${customerId}${qs ? `?${qs}` : ''}`);
  return unwrap<BrandCustomerDetail>(res);
};

export const getBrandCustomerOrders = async (
  customerId: number,
  params: { brandId?: number; storeId?: number; fromDate?: string; toDate?: string; page?: number; size?: number } = {},
): Promise<BrandCustomerOrdersResponse> => {
  const query = new URLSearchParams();
  if (params.brandId && params.brandId > 0) query.append('brandId', String(params.brandId));
  if (params.storeId && params.storeId > 0) query.append('storeId', String(params.storeId));
  if (params.fromDate?.trim()) query.append('fromDate', params.fromDate.trim());
  if (params.toDate?.trim()) query.append('toDate', params.toDate.trim());
  if (params.page && params.page > 0) query.append('page', String(params.page));
  if (params.size && params.size > 0) query.append('size', String(params.size));
  const qs = query.toString();
  const res = await api.get(`/brand/customers/${customerId}/orders${qs ? `?${qs}` : ''}`);
  return unwrap<BrandCustomerOrdersResponse>(res);
};

export const getBrandCustomerVouchers = async (
  customerId: number,
  params: { brandId?: number; status?: string; page?: number; size?: number } = {},
): Promise<BrandCustomerVouchersResponse> => {
  const query = new URLSearchParams();
  if (params.brandId && params.brandId > 0) query.append('brandId', String(params.brandId));
  if (params.status) query.append('status', params.status);
  if (params.page && params.page > 0) query.append('page', String(params.page));
  if (params.size && params.size > 0) query.append('size', String(params.size));
  const qs = query.toString();
  const res = await api.get(`/brand/customers/${customerId}/vouchers${qs ? `?${qs}` : ''}`);
  return unwrap<BrandCustomerVouchersResponse>(res);
};

export const getBrandCustomerTierHistory = async (
  customerId: number,
  brandId?: number,
): Promise<BrandCustomerTierHistoryItem[]> => {
  const qs = brandId && brandId > 0 ? `?brandId=${brandId}` : '';
  const res = await api.get(`/brand/customers/${customerId}/tier-history${qs ? `?${qs}` : ''}`);
  return unwrap<BrandCustomerTierHistoryItem[]>(res);
};

export const setBrandCustomerTier = async (
  customerId: number,
  payload: SetBrandCustomerTierPayload,
): Promise<{ message?: string; data: SetBrandCustomerTierResponse }> => {
  const res = (await api.post(`/brand/customers/${customerId}/tier`, payload)) as ApiEnvelope<SetBrandCustomerTierResponse>;
  return {
    message: res?.message,
    data: unwrap<SetBrandCustomerTierResponse>(res),
  };
};
