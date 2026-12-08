import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const authServiceSource = readFileSync(
  new URL('./auth.ts', import.meta.url),
  'utf8',
);
const storesServiceSource = readFileSync(
  new URL('./stores.ts', import.meta.url),
  'utf8',
);
const userDropdownSource = readFileSync(
  new URL('../components/header/UserDropdown.tsx', import.meta.url),
  'utf8',
);
const changePasswordModalSource = readFileSync(
  new URL('../components/modals/ChangePasswordModal.tsx', import.meta.url),
  'utf8',
);
const resetStorePasswordModalSource = readFileSync(
  new URL('../components/modals/ResetStorePasswordModal.tsx', import.meta.url),
  'utf8',
);
const storeDetailPageSource = readFileSync(
  new URL('../app/(brand)/stores/[id]/page.tsx', import.meta.url),
  'utf8',
);

test('auth service exposes changePasswordAPI hitting /auth/change-password', () => {
  assert.match(authServiceSource, /export const changePasswordAPI =/);
  assert.match(authServiceSource, /\/auth\/change-password/);
});

test('stores service exposes getStoreAccounts and resetStorePassword endpoints', () => {
  assert.match(storesServiceSource, /export const getStoreAccounts =/);
  assert.match(storesServiceSource, /\/stores\/\$\{id\}\/accounts/);
  assert.match(storesServiceSource, /export const resetStorePassword =/);
  assert.match(storesServiceSource, /\/stores\/\$\{id\}\/reset-password/);
});

test('UserDropdown exposes Đổi mật khẩu action and renders ChangePasswordModal', () => {
  assert.match(userDropdownSource, /Đổi mật khẩu/);
  assert.match(userDropdownSource, /ChangePasswordModal/);
});

test('ChangePasswordModal uses createPortal, calls changePasswordAPI, and validates password fields', () => {
  assert.match(changePasswordModalSource, /createPortal/);
  assert.match(changePasswordModalSource, /changePasswordAPI/);
  assert.match(changePasswordModalSource, /currentPassword/);
  assert.match(changePasswordModalSource, /newPassword/);
  assert.match(changePasswordModalSource, /confirmNewPassword/);
});

test('ResetStorePasswordModal uses createPortal and calls getStoreAccounts and resetStorePassword', () => {
  assert.match(resetStorePasswordModalSource, /createPortal/);
  assert.match(resetStorePasswordModalSource, /getStoreAccounts/);
  assert.match(resetStorePasswordModalSource, /resetStorePassword/);
});

test('StoreDetailPage wires ResetStorePasswordModal and Đổi mật khẩu trigger', () => {
  assert.match(storeDetailPageSource, /ResetStorePasswordModal/);
  assert.match(storeDetailPageSource, /Đổi mật khẩu/);
});
