"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { changePasswordAPI } from "@/services/auth";
import { useAuthStore } from "@/store/authStore";

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ChangePasswordModal({
  isOpen,
  onClose,
}: ChangePasswordModalProps) {
  const { user } = useAuthStore();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentPassword) {
      setErrorMsg("Vui lòng nhập mật khẩu hiện tại.");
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
    if (currentPassword === newPassword) {
      setErrorMsg("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setSubmitting(true);
    try {
      await changePasswordAPI({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      toast.success("Đổi mật khẩu thành công");
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string }; message?: string };
      const msg =
        apiErr?.data?.message ||
        apiErr?.message ||
        "Không thể đổi mật khẩu. Vui lòng thử lại.";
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

  return createPortal(
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[480px] m-4">
      <div className="relative w-full rounded-3xl bg-white p-6 dark:bg-gray-900">
        <div className="pr-10 mb-5">
          <h4 className="text-xl font-semibold text-gray-900 dark:text-white/90">
            Đổi mật khẩu
          </h4>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Cập nhật mật khẩu cho tài khoản{" "}
            <span className="font-medium text-gray-700 dark:text-gray-200">
              {user?.fullName || user?.email || "đang đăng nhập"}
            </span>
            .
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-800/50 dark:bg-error-950/30 dark:text-error-400">
              {errorMsg}
            </div>
          )}

          <div>
            <Label htmlFor="current-password">
              Mật khẩu hiện tại <span className="text-error-500">*</span>
            </Label>
            <div className="relative mt-2">
              <input
                id="current-password"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại"
                className={inputBaseClass}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                {showCurrent ? (
                  <EyeIcon className="fill-current" />
                ) : (
                  <EyeCloseIcon className="fill-current" />
                )}
              </button>
            </div>
          </div>

          <div>
            <Label htmlFor="new-password">
              Mật khẩu mới <span className="text-error-500">*</span>
            </Label>
            <div className="relative mt-2">
              <input
                id="new-password"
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
            <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
              Mật khẩu mới phải có ít nhất 6 ký tự.
            </p>
          </div>

          <div>
            <Label htmlFor="confirm-new-password">
              Xác nhận mật khẩu mới <span className="text-error-500">*</span>
            </Label>
            <div className="relative mt-2">
              <input
                id="confirm-new-password"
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
              {submitting ? "Đang lưu..." : "Lưu mật khẩu"}
            </button>
          </div>
        </form>
      </div>
    </Modal>,
    document.body
  );
}
