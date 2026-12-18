import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWideReportRoute } from '../layout/reportLayoutRoutes.ts';
import {
  buildBrandCustomersQueryString,
  buildCustomerDetailHref,
  buildCustomersListHref,
  formatVndCurrency,
  mapCustomer360ToExcelSheets,
  mapCustomersToExcelRows,
  validateSingleVoucherForm,
} from './brandCustomerContracts.ts';

test('reportLayoutRoutes marks /customers and /customers/[id] as wide report routes', () => {
  assert.equal(isWideReportRoute('/customers'), true);
  assert.equal(isWideReportRoute('/customers/42'), true);
  assert.equal(isWideReportRoute('/vouchers'), false);
});

test('buildBrandCustomersQueryString serializes active filters cleanly', () => {
  const qs = buildBrandCustomersQueryString({
    brandId: 15,
    keyword: ' 0901 ',
    tierId: 103,
    manualOnly: true,
    minSpend: 500000,
    maxSpend: 2000000,
    minOrders: 2,
    storeId: 1501,
    productId: 101,
    fromDate: '2026-12-01',
    toDate: '2026-12-18',
    inactiveDays: 30,
    sortBy: 'brandTotalSpend',
    sortDir: 'desc',
    page: 2,
    size: 50,
  });

  const params = new URLSearchParams(qs);
  assert.equal(params.get('brandId'), '15');
  assert.equal(params.get('keyword'), '0901');
  assert.equal(params.get('tierId'), '103');
  assert.equal(params.get('manualOnly'), 'true');
  assert.equal(params.get('minSpend'), '500000');
  assert.equal(params.get('storeId'), '1501');
  assert.equal(params.get('productId'), '101');
  assert.equal(params.get('inactiveDays'), '30');
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('size'), '50');
});

test('validateSingleVoucherForm validates Percentage, Amount, FreeProduct, and custom code safety', () => {
  assert.equal(
    validateSingleVoucherForm({
      rewardType: 4,
      productId: null,
      quantity: 1,
      validityDays: 30,
    }),
    'Vui lòng chọn sản phẩm tặng thuộc thương hiệu.',
  );

  assert.equal(
    validateSingleVoucherForm({
      rewardType: 4,
      productId: 101,
      quantity: 11,
      validityDays: 30,
    }),
    'Số lượng ly tặng phải từ 1 đến 10.',
  );

  assert.equal(
    validateSingleVoucherForm({
      rewardType: 1,
      discountPercent: 120,
      validityDays: 30,
    }),
    'Phần trăm giảm phải từ 1% đến 100%.',
  );

  assert.equal(
    validateSingleVoucherForm({
      rewardType: 2,
      amount: 20000,
      validityDays: 30,
      code: 'BAD/CODE',
    }),
    'Mã voucher không được chứa khoảng trắng hoặc ký tự đặc biệt (/, \\, ?, #, &, %).',
  );

  assert.equal(
    validateSingleVoucherForm({
      rewardType: 4,
      productId: 101,
      quantity: null,
      validityDays: 30,
    }),
    'Số lượng ly tặng phải từ 1 đến 10.',
  );

  assert.equal(
    validateSingleVoucherForm({
      rewardType: 1,
      discountPercent: 20,
      validityDays: null,
    }),
    'Thời hạn hiệu lực phải từ 1 đến 365 ngày.',
  );

  assert.equal(
    validateSingleVoucherForm({
      rewardType: 4,
      productId: 101,
      quantity: 2,
      minOrderAmount: 50000,
      validityDays: 30,
      code: 'VIPMATCHA',
    }),
    null,
  );
});

test('formatVndCurrency renders 0₫ instead of dash and href helpers preserve Administrator brandId', () => {
  assert.match(formatVndCurrency(0), /^0\s?₫$/);
  assert.match(formatVndCurrency(180000), /180[.,]000/);
  assert.equal(buildCustomerDetailHref(42, true, 15), '/customers/42?brandId=15');
  assert.equal(buildCustomerDetailHref(42, false, 15), '/customers/42');
  assert.equal(buildCustomersListHref(true, 15), '/customers?brandId=15');
  assert.equal(buildCustomersListHref(false, 15), '/customers');
});

test('Excel mappers build Brand-scoped directory and 360° sheets', () => {
  const dirRows = mapCustomersToExcelRows([
    {
      customerId: 1,
      fullName: 'Nguyen Van An',
      phone: '0901000001',
      email: 'an@test.vn',
      membershipCardCode: 'PAS-001',
      currentTierId: 103,
      currentTierName: 'Gold',
      isManualTier: true,
      lifetimeEligibleSpend: 1200000,
      currentPointsBalance: 120,
      brandOrderCount: 2,
      brandTotalSpend: 180000,
      lastOrderAt: '2026-12-16T10:00:00',
      enrolledAt: '2026-09-01T08:00:00',
      activeVoucherCount: 1,
    },
  ]);
  assert.equal(dirRows.length, 1);
  assert.equal(dirRows[0]['Hạng thành viên'], 'Gold (Thủ công)');
  assert.equal(dirRows[0]['Chi tiêu tại Brand (VND)'], 180000);

  const sheets = mapCustomer360ToExcelSheets({
    customerId: 1,
    brandId: 15,
    fullName: 'Nguyen Van An',
    phone: '0901000001',
    email: 'an@test.vn',
    membershipCardCode: 'PAS-001',
    enrolledAt: '2026-09-01T08:00:00',
    currentTierId: 103,
    currentTierName: 'Gold',
    isManualTier: true,
    manualTierReason: 'VIP Partner',
    manualTierUpdatedAtUtc: '2026-12-10T05:00:00Z',
    manualTierUpdatedBy: 'boss_passion',
    lifetimeEligibleSpend: 1200000,
    currentPointsBalance: 120,
    lifetimePoints: 200,
    totalOrders: 2,
    totalSpend: 180000,
    averageOrderValue: 90000,
    firstOrderAt: '2026-12-01T08:00:00',
    lastOrderAt: '2026-12-16T10:00:00',
    periodOrders: 2,
    periodSpend: 180000,
    activeVoucherCount: 1,
    storeBreakdown: [
      { storeId: 1501, storeName: 'Passion Q1', visitCount: 1, totalSpend: 100000, sharePercent: 55.56, lastVisitAt: '2026-12-16T10:00:00' },
    ],
    productBreakdown: [
      { productId: 101, productName: 'Matcha Latte', categoryName: 'Tra', totalQuantity: 2, orderCount: 1, totalRevenue: 100000, lastOrderedAt: '2026-12-16T10:00:00' },
    ],
  });
  assert.deepEqual(
    sheets.map((s) => s.name),
    ['Tổng quan', 'Theo cửa hàng', 'Theo sản phẩm'],
  );
  assert.equal(sheets[1].rows[0]['Cửa hàng'], 'Passion Q1');
  assert.equal(sheets[2].rows[0]['Món đã gọi'], 'Matcha Latte');
});

test('navigation and CRM pages expose required routes and components', () => {
  const navSource = readFileSync(new URL('../layout/navigation.tsx', import.meta.url), 'utf8');
  const serviceSource = readFileSync(new URL('./brandCustomers.ts', import.meta.url), 'utf8');
  const listPageSource = readFileSync(new URL('../app/(brand)/customers/page.tsx', import.meta.url), 'utf8');
  const detailPageSource = readFileSync(new URL('../app/(brand)/customers/[id]/page.tsx', import.meta.url), 'utf8');
  const proxySource = readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8');

  assert.match(navSource, /Khách hàng/);
  assert.match(navSource, /path:\s*["']\/customers["']/);
  assert.match(proxySource, /path\.startsWith\(['"]\/customers['"]\)/);
  assert.match(serviceSource, /\/brand\/customers\/filter-options/);
  assert.match(serviceSource, /\/brand\/customers/);
  assert.match(serviceSource, /\/tier-history/);
  assert.match(listPageSource, /ReportTable/);
  assert.match(listPageSource, /IssueCustomerVoucherModal/);
  assert.match(listPageSource, /ExportExcelButton/);
  assert.match(detailPageSource, /CustomerTierOverrideModal/);
  assert.match(detailPageSource, /IssueCustomerVoucherModal/);
  assert.match(detailPageSource, /ExportExcelButton/);
});
