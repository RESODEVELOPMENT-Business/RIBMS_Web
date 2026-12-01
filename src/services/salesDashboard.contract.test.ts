import assert from 'node:assert/strict';
import { test } from 'node:test';
import XLSX from 'xlsx';
import { buildPlatformRevenueSheets } from '../app/(brand)/sales-dashboard/utils/platformRevenueExport.ts';
import type { PlatformRevenueSection, PlatformSalesSection } from './salesDashboard';

function section(gross: number, discount: number, net: number, count: number): PlatformSalesSection {
  return {
    revenue: { totalAmountBeforeDiscount: gross, promotionDiscount: discount, salesDiscount: 0, totalDiscount: discount, actualRevenue: net },
    invoices: { total: count, atStore: 0, takeAway: count, delivery: 0 },
    paymentMethodRevenues: [],
  };
}

function fixture(): PlatformRevenueSection {
  return { grab: section(100000, 15000, 85000, 1), shopee: section(200000, 20000, 180000, 2) };
}

test('platform export preserves gross, complete discount, net and distinct invoice counts for each platform', () => {
  const rows = buildPlatformRevenueSheets(fixture())[0].rows;
  assert.deepEqual(rows, [
    { 'Nền tảng': 'Grab', 'Doanh thu trước giảm giá (VND)': 100000, 'Tổng giảm giá (VND)': 15000, 'Doanh thu thực tế (VND)': 85000, 'Tổng số hóa đơn': 1 },
    { 'Nền tảng': 'Shopee', 'Doanh thu trước giảm giá (VND)': 200000, 'Tổng giảm giá (VND)': 20000, 'Doanh thu thực tế (VND)': 180000, 'Tổng số hóa đơn': 2 },
  ]);
});

test('combined promotion, platform and item discounts use the authoritative total exactly once', () => {
  const input = fixture();
  input.grab.revenue = { totalAmountBeforeDiscount: 100000, promotionDiscount: 17000, salesDiscount: 5000, totalDiscount: 22000, actualRevenue: 78000 };
  const row = buildPlatformRevenueSheets(input)[0].rows[0];
  assert.equal(row['Tổng giảm giá (VND)'], 22000);
  assert.equal(row['Doanh thu thực tế (VND)'], 78000);
});

test('export does not reconstruct stored net from payment amounts or gross minus discount', () => {
  const input = fixture();
  input.grab = section(10000, 15000, 0, 1);
  input.grab.paymentMethodRevenues = [{ paymentType: 60, paymentTypeName: 'Grab', amount: 999, transactionCount: 2 }];
  const sheets = buildPlatformRevenueSheets(input);
  assert.equal(sheets[0].rows[0]['Doanh thu thực tế (VND)'], 0);
  assert.equal(sheets[0].rows[0]['Tổng giảm giá (VND)'], 15000);
  assert.equal(sheets[1].rows[0]['Tổng tiền (VND)'], 999);
});

test('legacy API without platform sections does not fabricate zero platform sheets', () => {
  assert.deepEqual(buildPlatformRevenueSheets(undefined), []);
});

test('empty platforms keep two zero revenue rows and zero payment denominator stays finite', () => {
  const input = { grab: section(0, 0, 0, 0), shopee: section(0, 0, 0, 0) };
  input.grab.paymentMethodRevenues = [{ paymentType: 60, paymentTypeName: 'Grab', amount: 0, transactionCount: 0 }];
  const sheets = buildPlatformRevenueSheets(input);
  assert.equal(sheets[0].rows.length, 2);
  assert.equal(sheets[0].rows[1]['Tổng số hóa đơn'], 0);
  assert.equal(sheets[1].rows[0]['Tỷ lệ (%)'], 0);
  assert.ok(sheets[1].rows.every(row => Number.isFinite(row['Tỷ lệ (%)'])));
});

test('payment percentages use each platform denominator and transactions do not replace invoice counts', () => {
  const input = fixture();
  input.grab.paymentMethodRevenues = [
    { paymentType: 60, paymentTypeName: 'Grab A', amount: 30, transactionCount: 3 },
    { paymentType: 160, paymentTypeName: 'Grab B', amount: 70, transactionCount: 1 },
  ];
  input.shopee.paymentMethodRevenues = [{ paymentType: 61, paymentTypeName: 'Shopee', amount: 200, transactionCount: 5 }];
  const sheets = buildPlatformRevenueSheets(input);
  assert.deepEqual(sheets[1].rows.map(row => row['Tỷ lệ (%)']), [30, 70, 100]);
  assert.equal(sheets[0].rows[0]['Tổng số hóa đơn'], 1);
  assert.equal(sheets[0].rows[1]['Tổng số hóa đơn'], 2);
  assert.deepEqual(sheets[1].rows.map(row => row['Số giao dịch']), [3, 1, 5]);
});

test('platform export leaves API payload untouched', () => {
  const input = fixture();
  const before = structuredClone(input);
  buildPlatformRevenueSheets(input);
  assert.deepEqual(input, before);
});

test('Excel roundtrip preserves numeric money and invoice values with the actual sheet names', () => {
  const sheets = buildPlatformRevenueSheets(fixture());
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(sheet.rows), sheet.name);
  const restored = XLSX.read(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
  assert.deepEqual(restored.SheetNames, ['Doanh thu từ nền tảng', 'Thanh toán nền tảng']);
  const rows = XLSX.utils.sheet_to_json(restored.Sheets['Doanh thu từ nền tảng']);
  assert.deepEqual(rows, sheets[0].rows);
});
