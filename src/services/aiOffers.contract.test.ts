import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const serviceSource = readFileSync(
  new URL('./aiOffers.ts', import.meta.url),
  'utf8',
);
const pageSource = readFileSync(
  new URL('../app/(brand)/ai-offers/page.tsx', import.meta.url),
  'utf8',
);
const navSource = readFileSync(
  new URL('../layout/navigation.tsx', import.meta.url),
  'utf8',
);

test('aiOffers service exposes config, batch approval, BOM COGS sync, and uplift report APIs', () => {
  assert.match(serviceSource, /export const getAiOfferConfig =/);
  assert.match(serviceSource, /export const upsertAiOfferConfig =/);
  assert.match(serviceSource, /export const getAiOfferBatches =/);
  assert.match(serviceSource, /export const approveAiOfferBatch =/);
  assert.match(serviceSource, /export const rejectAiOfferBatch =/);
  assert.match(serviceSource, /export const syncBomCogs =/);
  assert.match(serviceSource, /export const getAiOfferUpliftReport =/);

  assert.match(serviceSource, /\/admin\/ai-offers/);
  assert.match(serviceSource, /\/config/);
  assert.match(serviceSource, /\/batches/);
  assert.match(serviceSource, /\/sync-bom-cogs/);
  assert.match(serviceSource, /\/uplift-report/);
});

test('navigation exposes AI Offer Cá nhân hóa for BrandManager and Administrator', () => {
  assert.match(navSource, /AI Offer Cá nhân hóa/);
  assert.match(navSource, /\/ai-offers/);
});

test('ai-offers page provides 3 tabs, AutoPilot toggles, and BOM COGS sync action', () => {
  assert.match(pageSource, /Cấu hình Pilot (&|&amp;) Guardrail/);
  assert.match(pageSource, /Hàng đợi Duyệt Batch/);
  assert.match(pageSource, /Hiệu quả Target vs\. Control/);
  assert.match(pageSource, /AutoPilot/);
  assert.match(pageSource, /ApprovalRequired/);
  assert.match(pageSource, /Tính giá vốn từ Hàng Hóa (&|&amp;) BOM/);
  assert.match(pageSource, /getStores/);
  assert.match(pageSource, /Phạm vi cửa hàng áp dụng Pilot/);
  assert.match(pageSource, /Áp dụng toàn Brand/);
});
