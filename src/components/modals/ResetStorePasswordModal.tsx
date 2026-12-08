"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import {
  getStoreAccounts,
  resetStorePassword,
  type StoreAccount,
} from "@/services/stores";

interface ResetStorePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeId: number;
  storeName?: string;
}

export default function ResetStorePasswordModal({
  isOpen,
  onClose,
  storeId,
  storeName,
}: ResetStorePasswordModalProps) {
  const [accounts, setAccounts] = useState<StoreAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchAccounts = useCallback(async () => {
    if (!storeId) return;
    setLoadingAccounts(true);
    setLoadError(null);
    try {
      const res = await getStoreAccounts(storeId);
      const list: StoreAccount[] = Array.isArray(res?.data) ? res.data : [];
      setAccounts(list);
      setSelectedAccountId(list[0]?.id ?? "");
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string }; message?: string };
      const msg =
        apiErr?.data?.message ||
        apiErr?.message ||
        "Không thể tải danh sách tài khoản cửa hàng.";
      setLoadError(msg);
      setAccounts([]);
      setSelectedAccountId("");
    } finally {
      setLoadingAccounts(false);
    }
  }, [storeId]);

  useEffect(() => {
    if (isOpen && storeId) {
      fetchAccounts();
    } else if (!isOpen) {
      setAccounts([]);
      setSelectedAccountId("");
      setLoadError(null);
      setNewPassword("");
      setConfirmNewPassword("");
      setShowNew(false);
      setShowConfirm(false);
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [isOpen, storeId, fetchAccounts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedAccountId) {
      setErrorMsg("Vui lòng chọn tài khoản cửa hàng.");
      return;
    }
    if (!newPassword.trim() || newPassword.length < 6) {
      setErrorMsg("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword.length > 128) {
      setErrorMsg("Mật khẩu mới không được vượt quá 128 ký tự.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg("Mật khẩu xác nhận không khớp.");
      return;
    }

    setSubmitting(true);
    try {
      await resetStorePassword(storeId, {
        accountId: selectedAccountId,
        newPassword,
        confirmNewPassword,
      });
      toast.success("Đổi mật khẩu tài khoản cửa hàng thành công");
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string }; message?: string };
      const msg =
        apiErr?.data?.message ||
        apiErr?.message ||
        "Không thể đổi mật khẩu tài khoản cửa hàng.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  const inputBaseClass =
    "h-11 w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 pr-11 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800";

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  return createPortal(
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[500px] m-4">
      <div className="relative w-full rounded-3xl bg-white p-6 dark:bg-gray-900">
        <div className="pr-10 mb-5">
          <h4 className="text-xl font-semibold text-gray-900 dark:text-white/90">
            Đổi mật khẩu tài khoản cửa hàng
          </h4>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {storeName ? (
              <>
                Đặt lại mật khẩu đăng nhập cho{" "}
                <span className="font-medium text-gray-700 dark:text-gray-200">
                  {storeName}
                </span>
                .
              </>
            ) : (
              "Đặt lại mật khẩu đăng nhập cho tài khoản cửa hàng."
            )}
          </p>
        </div>

        {loadingAccounts ? (
          <div className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
            Đang tải tài khoản cửa hàng...
          </div>
        ) : loadError ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-800/50 dark:bg-error-950/30 dark:text-error-400">
              {loadError}
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-lg bg-white px-4 py-3 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={fetchAccounts}
                className="inline-flex items-center justify-center rounded-lg bg-brand-500 px-4 py-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
              >
                Thử lại
              </button>
            </div>
          </div>
        ) : accounts.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              Cửa hàng này chưa có tài khoản đăng nhập để đổi mật khẩu.
            </div>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-lg bg-white px-4 py-3 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
              >
                Đóng
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-800/50 dark:bg-error-950/30 dark:text-error-400">
                {errorMsg}
              </div>
            )}

            {accounts.length === 1 && selectedAccount ? (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/60">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  Tài khoản đăng nhập
                </p>
                <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                  {selectedAccount.userName}
                </p>
                {(selectedAccount.fullName || selectedAccount.email) && (
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {[selectedAccount.fullName, selectedAccount.email]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <Label htmlFor="store-account-select">
                  Tài khoản cửa hàng <span className="text-error-500">*</span>
                </Label>
                <select
                  id="store-account-select"
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="mt-2 h-11 w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.userName}
                      {acc.email ? ` (${acc.email})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <Label htmlFor="store-new-password">
                Mật khẩu mới <span className="text-error-500">*</span>
              </Label>
              <div className="relative mt-2">
                <input
                  id="store-new-password"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className={inputBaseClass}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  {showNew ? (
                    <EyeIcon className="fill-current" />
                  ) : (
                    <EyeCloseIcon className="fill-current" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <Label htmlFor="store-confirm-password">
                Xác nhận mật khẩu mới <span className="text-error-500">*</span>
              </Label>
              <div className="relative mt-2">
                <input
                  id="store-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className={inputBaseClass}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  {showConfirm ? (
                    <EyeIcon className="fill-current" />
                  ) : (
                    <EyeCloseIcon className="fill-current" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="inline-flex items-center justify-center rounded-lg bg-white px-4 py-3 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center rounded-lg bg-brand-500 px-4 py-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-brand-300"
              >
                {submitting ? "Đang lưu..." : "Cập nhật mật khẩu"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>,
    document.body
  );
}
