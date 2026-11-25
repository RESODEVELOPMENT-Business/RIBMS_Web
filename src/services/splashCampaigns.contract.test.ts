import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const splashServiceSource = readFileSync(
  new URL('./splashCampaigns.ts', import.meta.url),
  'utf8',
);
const splashPageSource = readFileSync(
  new URL('../app/(brand)/splash-campaign/page.tsx', import.meta.url),
  'utf8',
);

test('splashCampaigns service exposes CRUD, config, upload and types', () => {
  assert.match(splashServiceSource, /export const getSplashCampaigns =/);
  assert.match(splashServiceSource, /export const createSplashCampaign =/);
  assert.match(splashServiceSource, /export const updateSplashCampaign =/);
  assert.match(splashServiceSource, /export const deleteSplashCampaign =/);
  assert.match(splashServiceSource, /export const getSplashConfig =/);
  assert.match(splashServiceSource, /export const saveSplashConfig =/);
  assert.match(splashServiceSource, /export const uploadSplashMedia =/);

  assert.match(splashServiceSource, /\/admin\/splash-campaigns/);
  assert.match(splashServiceSource, /\/admin\/splash-config/);
  assert.match(splashServiceSource, /FrequencyMode/);
});

test('splash-campaign page provides campaign management and default config tabs', () => {
  assert.match(splashPageSource, /Chiến dịch Splash/);
  assert.match(splashPageSource, /Cấu hình mặc định & Tần suất/);
  assert.match(splashPageSource, /Tạo chiến dịch mới/);
  assert.match(splashPageSource, /OncePerDay/);
  assert.match(splashPageSource, /EveryLaunch/);
  assert.match(splashPageSource, /Video|Image/);
});
