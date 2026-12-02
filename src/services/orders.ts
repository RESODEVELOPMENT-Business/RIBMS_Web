import { apiClient } from './apiClient';

export interface OrderDetail {
  orderDetailId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  finalAmount: number;
  isAddition: boolean;
}

export interface OrderPayment {
  type: number;
  name?: string;
  cardCode?: string;
}

export interface OrderItem {
  orderId: number;
  invoiceId: string;
  storeId: number;
  storeName?: string | null;
  orderStatus: number;
  orderType: number;
  paymentType?: number | null;
  paymentTypeName?: string | null;
  checkInDate: string;
  totalAmount: number;
  discount: number;
  finalAmount: number;
  sourceId?: number | null;
  sourceType?: number | null;
  sourceName?: string | null;
  notes?: string;
  itemCount: number;
  orderDetails: OrderDetail[];
  payments?: OrderPayment[];
}

export interface PaginatedResult<T> {
  page: number;
  size: number;
  total: number;
  totalPages: number;
  items: T[];
}

export interface UpdateOrderPayload {
  status?: number | null;
  paymentType?: number | null;
}

export const getOrders = async (
  storeId: number | null | undefined,
  page = 1,
  size = 20,
  status?: number | null,
  fromDate?: string | null,
  toDate?: string | null,
  brandId?: number | null
): Promise<{ data: PaginatedResult<OrderItem> }> => {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (storeId !== undefined && storeId !== null && storeId > 0) {
    params.set('storeId', String(storeId));
  } else if (brandId !== undefined && brandId !== null && brandId > 0) {
    params.set('brandId', String(brandId));
  }
  if (status !== undefined && status !== null) {
    params.set('status', String(status));
  }
  if (fromDate) {
    params.set('fromDate', fromDate);
  }
  if (toDate) {
    params.set('toDate', toDate);
  }
  return await apiClient(`/orders?${params.toString()}`);
};

export const updateOrder = async (orderId: number, payload: UpdateOrderPayload) => {
  return await apiClient(`/orders/${orderId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};
