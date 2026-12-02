'use client';

import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import { getStores } from '@/services/stores';
import { getOrders, updateOrder, OrderItem } from '@/services/orders';
import { getPaymentTypesByBrand, PaymentType } from '@/services/paymentTypes';
import { Modal } from '@/components/ui/modal';
import StoreDateFilter from '@/components/sales-dashboard/StoreDateFilter';
import { getPresetDateRange } from '@/lib/vietnamDate';
import {
  TaskIcon,
  GridIcon
} from '@/icons';
import ReportTable, { type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';

const STATUS_MAPPINGS: Record<number, { text: string; badgeClass: string }> = {
  8: { text: 'Mới', badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800' },
  10: { text: 'Đang xử lý', badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' },
  17: { text: 'POS Đang xử lý', badgeClass: 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700' },
  11: { text: 'POS Hoàn tất', badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' },
  2: { text: 'Hoàn tất', badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-700' },
  13: { text: 'POS Hủy', badgeClass: 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' },
  3: { text: 'Đã hủy', badgeClass: 'bg-red-100 text-red-800 border border-red-300 dark:bg-red-900/40 dark:text-red-300 dark:border-red-700' },
  12: { text: 'POS Hủy trước CB', badgeClass: 'bg-gray-100 text-gray-700 border border-gray-200 dark:bg-gray-800/80 dark:text-gray-400 dark:border-gray-700' },
  4: { text: 'Hủy trước CB', badgeClass: 'bg-gray-200 text-gray-800 border border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600' },
  18: { text: 'Redeem Thất bại', badgeClass: 'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800' },
};

const ORDER_TYPE_MAPPINGS: Record<number, { text: string; badgeClass: string }> = {
  4: { text: 'Tại quán', badgeClass: 'bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800' },
  5: { text: 'Mang về', badgeClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800' },
  6: { text: 'Giao hàng', badgeClass: 'bg-pink-50 text-pink-700 border border-pink-200 dark:bg-pink-900/30 dark:text-pink-400 dark:border-pink-800' },
  8: { text: 'Thả món (CA)', badgeClass: 'bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800' },
  1: { text: 'Đặt Online', badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800' },
  7: { text: 'Nạp thẻ', badgeClass: 'bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' },
};

const formatVND = (value: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
};

const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

export default function OrdersPage() {
  const storeId = useAuthStore((state) => state.user?.adminStoreId);
  const brandId = useAuthStore((state) => state.user?.brandId);

  // Filters
  const [statusFilter, setStatusFilter] = useState<number | ''>('');
  const [typeFilter, setTypeFilter] = useState<number | ''>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Date filters (defaults: from 7 days ago to today)
  const [fromDate, setFromDate] = useState<string>(() => getPresetDateRange('7-days').fromDate);
  const [toDate, setToDate] = useState<string>(() => getPresetDateRange('7-days').toDate);

  // Pagination
  const [page, setPage] = useState<number>(1);
  const [size, setSize] = useState<number>(20);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);

  // Orders State
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);

  const [paymentTypes, setPaymentTypes] = useState<PaymentType[]>([]);
  const [paymentTypesLoading, setPaymentTypesLoading] = useState<boolean>(false);

  // Selected Order for Detail View
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [selectedStatus, setSelectedStatus] = useState<number | ''>('');
  const [selectedPaymentType, setSelectedPaymentType] = useState<number | ''>('');
  const [isSavingOrder, setIsSavingOrder] = useState<boolean>(false);

  useEffect(() => {
    const fetchPaymentTypes = async () => {
      if (!storeId) {
        setPaymentTypes([]);
        return;
      }

      setPaymentTypesLoading(true);
      try {
        const res = await getPaymentTypesByBrand(1, 100);
        if (res && res.data) {
          setPaymentTypes(res.data.items || res.data);
        } else {
          setPaymentTypes([]);
        }
      } catch (err) {
        console.error('Failed to fetch payment types:', err);
        toast.error('Không thể tải danh sách phương thức thanh toán');
      } finally {
        setPaymentTypesLoading(false);
      }
    };

    fetchPaymentTypes();
  }, [storeId]);

  // Fetch orders when filters change
  useEffect(() => {
    if (storeId) {
      fetchOrdersList();
    }
  }, [storeId, page, size, statusFilter, fromDate, toDate]);

  const fetchOrdersList = async () => {
    setOrdersLoading(true);
    try {
      const res = await getOrders(
        Number(storeId),
        page,
        size,
        statusFilter !== '' ? Number(statusFilter) : null,
        fromDate ? `${fromDate}T00:00:00` : null,
        toDate ? `${toDate}T23:59:59` : null
      );
      if (res && res.data) {
        setOrders(res.data.items || []);
        setTotalPages(res.data.totalPages || 1);
        setTotalItems(res.data.total || 0);
      } else {
        setOrders([]);
        setTotalPages(1);
        setTotalItems(0);
      }
    } catch (err: any) {
      console.error('Failed to fetch orders:', err);
      toast.error(err.message || 'Không thể tải danh sách đơn hàng');
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  // Local filtering by search term (Invoice ID) and type filter
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesSearch = searchTerm
        ? order.invoiceId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.orderId?.toString().includes(searchTerm)
        : true;
      const matchesType = typeFilter !== '' ? order.orderType === Number(typeFilter) : true;
      return matchesSearch && matchesType;
    });
  }, [orders, searchTerm, typeFilter]);

  const handleViewDetail = useCallback((order: OrderItem) => {
    setSelectedOrder(order);
    setSelectedStatus(order.orderStatus);
    setSelectedPaymentType(order.payments?.[0]?.type ?? '');
    setIsDetailOpen(true);
  }, []);

  const orderColumns = useMemo<ReportTableColumn<OrderItem>[]>(
    () => [
      {
        key: 'index',
        label: 'STT',
        align: 'center',
        hideable: false,
        cellClassName: 'text-gray-400',
        render: (_order, index) => (page - 1) * size + index + 1,
      },
      {
        key: 'invoiceId',
        label: 'Mã Hóa Đơn',
        align: 'left',
        sticky: true,
        cellClassName: 'font-semibold text-brand-600 dark:text-brand-400 whitespace-nowrap',
        render: (order) => order.invoiceId || `#${order.orderId}`,
      },
      {
        key: 'orderType',
        label: 'Loại Đơn',
        align: 'center',
        render: (order) => {
          const typeConf = ORDER_TYPE_MAPPINGS[order.orderType] || {
            text: 'Khác',
            badgeClass: 'bg-gray-100 text-gray-600',
          };
          return (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${typeConf.badgeClass}`}
            >
              {typeConf.text}
            </span>
          );
        },
      },
      {
        key: 'orderStatus',
        label: 'Trạng Thái',
        align: 'center',
        render: (order) => {
          const statusConf = STATUS_MAPPINGS[order.orderStatus] || {
            text: 'Không xác định',
            badgeClass: 'bg-gray-100 text-gray-600',
          };
          return (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${statusConf.badgeClass}`}
            >
              {statusConf.text}
            </span>
          );
        },
      },
      {
        key: 'checkInDate',
        label: 'Thời Gian Đặt',
        align: 'left',
        cellClassName: 'text-gray-600 dark:text-gray-400',
        render: (order) => formatDate(order.checkInDate),
      },
      {
        key: 'itemCount',
        label: 'Số Sản Phẩm',
        align: 'center',
        cellClassName: 'font-medium text-gray-700 dark:text-gray-300',
        render: (order) => order.itemCount,
      },
      {
        key: 'totalAmount',
        label: 'Tổng Cộng',
        align: 'right',
        cellClassName: 'text-gray-600 dark:text-gray-400 font-medium whitespace-nowrap',
        render: (order) => formatVND(order.totalAmount),
      },
      {
        key: 'discount',
        label: 'Chiết Khấu',
        align: 'right',
        cellClassName: 'text-red-500 font-medium whitespace-nowrap',
        render: (order) =>
          order.discount > 0 ? `-${formatVND(order.discount)}` : formatVND(0),
      },
      {
        key: 'finalAmount',
        label: 'Thực Thu',
        align: 'right',
        cellClassName: 'text-gray-900 dark:text-gray-100 font-extrabold whitespace-nowrap',
        render: (order) => formatVND(order.finalAmount),
      },
      {
        key: 'actions',
        label: 'Thao Tác',
        align: 'center',
        hideable: false,
        render: (order) => (
          <button
            onClick={() => handleViewDetail(order)}
            className="bg-emerald-50 hover:bg-[#00a651] hover:text-white dark:bg-emerald-950/20 text-emerald-600 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all"
          >
            Chi tiết
          </button>
        ),
      },
    ],
    [page, size, handleViewDetail],
  );

  const handleUpdateOrder = async () => {
    if (!selectedOrder) return;

    setIsSavingOrder(true);
    try {
      await updateOrder(selectedOrder.orderId, {
        status: selectedStatus !== '' ? Number(selectedStatus) : null,
        paymentType: selectedPaymentType !== '' ? Number(selectedPaymentType) : null,
      });

      toast.success('Đã cập nhật đơn hàng thành công');
      setIsDetailOpen(false);
      setSelectedOrder(null);
      await fetchOrdersList();
    } catch (err: any) {
      console.error('Failed to update order:', err);
      toast.error(err.message || 'Không thể cập nhật đơn hàng');
    } finally {
      setIsSavingOrder(false);
    }
  };

  return (
    <div className="w-full space-y-6 text-gray-800 dark:text-gray-100">

      {/* ── Header & Title ────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-600 to-indigo-600 dark:from-brand-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Quản Lý Đơn Hàng
          </h1>
        </div>
      </div>

      {/* ── Filters Section ──────────────────────────────────────── */}
      <StoreDateFilter
        fromDate={fromDate}
        toDate={toDate}
        onDateRangeChange={(from, to) => {
          setFromDate(from);
          setToDate(to);
          setPage(1);
        }}
        datePickerId="store-orders-date-range"
        extraFilters={
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Status Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                Trạng Thái Đơn Hàng
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value !== '' ? Number(e.target.value) : '');
                  setPage(1);
                }}
                className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all outline-none h-[42px]"
              >
                <option value="">Tất cả trạng thái</option>
                {Object.entries(STATUS_MAPPINGS).map(([code, config]) => (
                  <option key={code} value={code}>
                    {config.text}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                Loại Hóa Đơn
              </label>
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value !== '' ? Number(e.target.value) : '');
                }}
                className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all outline-none h-[42px]"
              >
                <option value="">Tất cả loại hình</option>
                {Object.entries(ORDER_TYPE_MAPPINGS).map(([code, config]) => (
                  <option key={code} value={code}>
                    {config.text}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
      />

      {/* ── Order List Table ─────────────────────────────────────── */}
      <ReportTable
        tableId="store.orders"
        columns={orderColumns}
        data={storeId ? filteredOrders : []}
        rowKey={(order) => order.orderId}
        loading={ordersLoading}
        loadingText="Đang tải danh sách đơn hàng..."
        search={{
          value: searchTerm,
          onChange: setSearchTerm,
          placeholder: 'Tìm theo Mã Hóa Đơn hoặc ID...',
        }}
        paginationMode="server"
        showPageSizeSelector
        pageSize={size}
        pageSizeOptions={[10, 20, 50, 100]}
        itemLabel="đơn hàng"
        onPageSizeChange={(nextSize) => {
          setSize(nextSize);
          setPage(1);
        }}
        currentPage={page}
        totalPages={totalPages}
        totalItems={totalItems}
        onPageChange={(nextPage) => setPage(nextPage)}
        emptyState={
          !storeId ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-4">
              <div className="h-16 w-16 bg-amber-50 dark:bg-amber-900/20 text-amber-500 rounded-full flex items-center justify-center mb-4">
                <GridIcon className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300">Vui lòng chọn cửa hàng</h3>
              <p className="text-sm text-gray-400 max-w-sm mt-1">Chọn một cửa hàng trong hệ thống để tải danh sách lịch sử đơn hàng chi tiết.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center px-4">
              <div className="h-16 w-16 bg-gray-50 dark:bg-gray-800/80 text-gray-400 rounded-full flex items-center justify-center mb-4">
                <TaskIcon className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300">Không tìm thấy đơn hàng nào</h3>
              <p className="text-sm text-gray-400 max-w-sm mt-1">Không có đơn hàng nào khớp với bộ lọc hoặc khoảng thời gian bạn đã chọn.</p>
            </div>
          )
        }
      />

      {/* ── Order Detail Modal ────────────────────────────────────── */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        className="max-w-3xl w-full p-6"
      >
        {selectedOrder && (
          <div className="space-y-6">
            {/* Modal Title */}
            <div className="border-b border-gray-100 dark:border-gray-800 pb-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900 dark:text-gray-100">
                  Chi Tiết Đơn Hàng: {selectedOrder.invoiceId || `#${selectedOrder.orderId}`}
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  ID Hệ Thống: <b>{selectedOrder.orderId}</b> | Thời gian: <b>{formatDate(selectedOrder.checkInDate)}</b>
                </p>
              </div>
            </div>

            {/* Main Info Blocks */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800/80 rounded-xl p-3.5 flex flex-col gap-1">
                <span className="text-2xs font-bold text-gray-400 uppercase tracking-wide">Trạng Thái</span>
                <span className={`inline-flex self-start items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${STATUS_MAPPINGS[selectedOrder.orderStatus]?.badgeClass}`}>
                  {STATUS_MAPPINGS[selectedOrder.orderStatus]?.text || 'Không xác định'}
                </span>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800/80 rounded-xl p-3.5 flex flex-col gap-1">
                <span className="text-2xs font-bold text-gray-400 uppercase tracking-wide">Loại Hình</span>
                <span className={`inline-flex self-start items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${ORDER_TYPE_MAPPINGS[selectedOrder.orderType]?.badgeClass}`}>
                  {ORDER_TYPE_MAPPINGS[selectedOrder.orderType]?.text || 'Khác'}
                </span>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800/80 rounded-xl p-3.5 flex flex-col gap-1">
                <span className="text-2xs font-bold text-gray-400 uppercase tracking-wide">Ghi Chú Đơn</span>
                <span className="text-xs font-medium text-gray-700 dark:text-gray-300 truncate">
                  {selectedOrder.notes || '(Không ghi chú)'}
                </span>
              </div>
            </div>

            {/* Update Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800/80 rounded-xl p-4 space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">
                  Cập Nhật Trạng Thái
                </label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value !== '' ? Number(e.target.value) : '')}
                  className="w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                >
                  {Object.entries(STATUS_MAPPINGS).map(([code, config]) => (
                    <option key={code} value={code}>
                      {config.text}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800/80 rounded-xl p-4 space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">
                  Phương Thức Thanh Toán
                </label>
                <select
                  value={selectedPaymentType}
                  onChange={(e) => setSelectedPaymentType(e.target.value !== '' ? Number(e.target.value) : '')}
                  className="w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
                  disabled={paymentTypesLoading}
                >
                  <option value="">-- Chọn phương thức thanh toán --</option>
                  {paymentTypes.map((paymentType) => {
                    const paymentTypeId = paymentType.id ?? paymentType.paymentTypeId;
                    return (
                      <option key={paymentTypeId} value={paymentTypeId}>
                        {paymentType.name || `Loại ${paymentTypeId}`}
                      </option>
                    );
                  })}
                </select>
                {paymentTypesLoading && (
                  <p className="text-xs text-gray-400">Đang tải danh sách phương thức thanh toán...</p>
                )}
                {selectedOrder?.payments?.[0]?.cardCode && (
                  <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-lg">
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                      Thẻ thành viên: {selectedOrder.payments[0].cardCode}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Product Details Table */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Danh Sách Món Ăn & Sản Phẩm ({selectedOrder.orderDetails?.length || 0})
              </h3>
              <div className="overflow-x-auto border border-gray-100 dark:border-gray-800 rounded-xl">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800 text-xs">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                    <tr>
                      <th className="px-4 py-2.5 text-center font-bold">STT</th>
                      <th className="px-4 py-2.5 text-left font-bold">Tên Món</th>
                      <th className="px-4 py-2.5 text-center font-bold">Loại</th>
                      <th className="px-4 py-2.5 text-center font-bold">Số Lượng</th>
                      <th className="px-4 py-2.5 text-right font-bold">Đơn Giá</th>
                      <th className="px-4 py-2.5 text-right font-bold">Thành Tiền</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-800">
                    {selectedOrder.orderDetails?.map((detail, index) => (
                      <tr key={detail.orderDetailId} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                        <td className="px-4 py-2 text-center text-gray-400 font-medium">{index + 1}</td>
                        <td className="px-4 py-2 font-bold text-gray-800 dark:text-gray-200">{detail.productName}</td>
                        <td className="px-4 py-2 text-center">
                          <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${detail.isAddition ? 'bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/20' : 'bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-950/20'}`}>
                            {detail.isAddition ? 'Kèm/Món thêm' : 'Món chính'}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-center font-extrabold text-gray-700 dark:text-gray-300">{detail.quantity}</td>
                        <td className="px-4 py-2 text-right text-gray-600 dark:text-gray-400 font-medium">{formatVND(detail.unitPrice)}</td>
                        <td className="px-4 py-2 text-right text-gray-900 dark:text-gray-100 font-extrabold">{formatVND(detail.finalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Calculations and Totals */}
            <div className="bg-gray-50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800/80 rounded-2xl p-4 flex flex-col gap-2 max-w-sm ml-auto">
              <div className="flex justify-between items-center text-xs text-gray-500">
                <span>Tổng Tiền Món:</span>
                <span className="font-semibold text-gray-700 dark:text-gray-300">{formatVND(selectedOrder.totalAmount)}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-red-500">
                <span>Chiết Khấu/Giảm Giá:</span>
                <span className="font-semibold">{selectedOrder.discount > 0 ? `-${formatVND(selectedOrder.discount)}` : formatVND(0)}</span>
              </div>
              <div className="h-px bg-gray-200 dark:bg-gray-800 my-1"></div>
              <div className="flex justify-between items-center text-sm font-extrabold text-gray-900 dark:text-gray-100">
                <span>Thực Thu (Payable):</span>
                <span className="text-brand-600 dark:text-brand-400 text-base">{formatVND(selectedOrder.finalAmount)}</span>
              </div>
            </div>

            {/* Close action */}
            <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsDetailOpen(false)}
                  className="bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-bold rounded-xl px-5 py-2.5 text-xs transition-all"
                >
                  Đóng
                </button>
                <button
                  onClick={handleUpdateOrder}
                  disabled={isSavingOrder || selectedStatus === ''}
                  className="bg-[#00a651] hover:bg-[#008d46] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl px-5 py-2.5 text-xs transition-all"
                >
                  {isSavingOrder ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}