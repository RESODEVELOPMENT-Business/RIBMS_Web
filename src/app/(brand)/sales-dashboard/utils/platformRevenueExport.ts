import type { PlatformRevenueSection } from '@/services/salesDashboard';
import type { ExcelSheet } from './excelExport';

export function buildPlatformRevenueSheets(platformRevenue?: PlatformRevenueSection): ExcelSheet[] {
  if (!platformRevenue) return [];

  const platforms = [
    { name: 'Grab', data: platformRevenue.grab },
    { name: 'Shopee', data: platformRevenue.shopee },
  ];

  return [
    {
      name: 'Doanh thu từ nền tảng',
      rows: platforms.map(({ name, data }) => ({
        'Nền tảng': name,
        'Doanh thu trước giảm giá (VND)': data.revenue.totalAmountBeforeDiscount,
        'Tổng giảm giá (VND)': data.revenue.totalDiscount,
        'Doanh thu thực tế (VND)': data.revenue.actualRevenue,
        'Tổng số hóa đơn': data.invoices.total,
      })),
    },
    {
      name: 'Thanh toán nền tảng',
      rows: platforms.flatMap(({ name, data }) => {
        const total = data.paymentMethodRevenues.reduce((sum, payment) => sum + payment.amount, 0);
        return data.paymentMethodRevenues.map((payment) => ({
          'Nền tảng': name,
          'Phương thức': payment.paymentTypeName,
          'Số giao dịch': payment.transactionCount,
          'Tổng tiền (VND)': payment.amount,
          'Tỷ lệ (%)': total > 0 ? Number((payment.amount / total * 100).toFixed(2)) : 0,
        }));
      }),
    },
  ];
}
