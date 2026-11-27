'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import {
  getHomeMediaActionOptions,
  type HomeMediaActionOption,
  type HomeMediaActionOptions,
} from '@/services/homeMedia';
import {
  createSplashCampaign,
  deleteSplashCampaign,
  getSplashCampaigns,
  getSplashConfig,
  saveSplashConfig,
  updateSplashCampaign,
  uploadSplashMedia,
  type SaveSplashCampaignPayload,
  type SplashBrandConfig,
  type SplashCampaignItem,
} from '@/services/splashCampaigns';

function toLocalDatetimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function toIsoString(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatDisplayDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function SplashCampaignPage() {
  const user = useAuthStore((state) => state.user);

  const [showSettings, setShowSettings] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [campaigns, setCampaigns] = useState<SplashCampaignItem[]>([]);
  const [config, setConfig] = useState<SplashBrandConfig | null>(null);
  const [actionOptions, setActionOptions] = useState<HomeMediaActionOptions | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<SplashCampaignItem | null>(null);

  // Form State for Modal
  const [formTitle, setFormTitle] = useState('');
  const [formMediaType, setFormMediaType] = useState<'Image' | 'Video'>('Video');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formThumbnailUrl, setFormThumbnailUrl] = useState('');
  const [formStorageKey, setFormStorageKey] = useState('');
  const [formDuration, setFormDuration] = useState('4.5');
  const [formAllowSkip, setFormAllowSkip] = useState(true);
  const [formActionType, setFormActionType] = useState('None');
  const [formActionKey, setFormActionKey] = useState('');
  const [formActionId, setFormActionId] = useState('');
  const [formActionExternalUrl, setFormActionExternalUrl] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formPriority, setFormPriority] = useState('0');
  const [formIsActive, setFormIsActive] = useState(true);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Config Form State
  const [configMediaUrl, setConfigMediaUrl] = useState('');
  const [configMediaType, setConfigMediaType] = useState<'Image' | 'Video'>('Image');
  const [configActionType, setConfigActionType] = useState('None');
  const [configActionKey, setConfigActionKey] = useState('');
  const [configActionId, setConfigActionId] = useState('');
  const [configFrequencyMode, setConfigFrequencyMode] = useState<'OncePerDay' | 'EveryLaunch'>('OncePerDay');
  const [configIsActive, setConfigIsActive] = useState(true);
  const [uploadingConfigMedia, setUploadingConfigMedia] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [campaignsRes, configRes, optionsRes] = await Promise.all([
        getSplashCampaigns(statusFilter),
        getSplashConfig(),
        getHomeMediaActionOptions(),
      ]);

      if (campaignsRes.data) setCampaigns(campaignsRes.data);
      if (configRes.data) {
        setConfig(configRes.data);
        setConfigMediaUrl(configRes.data.defaultMediaUrl ?? '');
        setConfigMediaType(configRes.data.defaultMediaType ?? 'Image');
        setConfigActionType(configRes.data.defaultActionType ?? 'None');
        setConfigActionKey(configRes.data.defaultActionTargetKey ?? '');
        setConfigActionId(configRes.data.defaultActionTargetId?.toString() ?? '');
        setConfigFrequencyMode(configRes.data.frequencyMode ?? 'OncePerDay');
        setConfigIsActive(configRes.data.isActive ?? true);
      }
      if (optionsRes.data) setActionOptions(optionsRes.data as HomeMediaActionOptions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu chiến dịch.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (user?.role === 'BrandManager' || user?.role === 'Administrator') {
      void loadData();
    }
  }, [loadData, user?.role]);

  const openCreateModal = () => {
    setEditingCampaign(null);
    setFormTitle('');
    setFormMediaType('Video');
    setFormMediaUrl('');
    setFormThumbnailUrl('');
    setFormStorageKey('');
    setFormDuration('4.5');
    setFormAllowSkip(true);
    setFormActionType('None');
    setFormActionKey('');
    setFormActionId('');
    setFormActionExternalUrl('');
    const now = new Date();
    setFormStartDate(toLocalDatetimeInput(now.toISOString()));
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    setFormEndDate(toLocalDatetimeInput(nextWeek.toISOString()));
    setFormPriority('0');
    setFormIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (camp: SplashCampaignItem) => {
    setEditingCampaign(camp);
    setFormTitle(camp.title);
    setFormMediaType(camp.mediaType);
    setFormMediaUrl(camp.mediaUrl);
    setFormThumbnailUrl(camp.thumbnailUrl ?? '');
    setFormStorageKey(camp.storageObjectKey ?? '');
    setFormDuration(camp.durationSeconds.toString());
    setFormAllowSkip(camp.allowSkip);
    setFormActionType(camp.actionType);
    setFormActionKey(camp.actionTargetKey ?? '');
    setFormActionId(camp.actionTargetId?.toString() ?? '');
    setFormActionExternalUrl(camp.actionExternalUrl ?? '');
    setFormStartDate(toLocalDatetimeInput(camp.startDate));
    setFormEndDate(toLocalDatetimeInput(camp.endDate));
    setFormPriority(camp.priority.toString());
    setFormIsActive(camp.isActive);
    setModalOpen(true);
  };

  const handleFileUpload = async (file: File) => {
    setUploadingMedia(true);
    setError('');
    try {
      const isVideo = file.name.toLowerCase().endsWith('.mp4');
      const res = await uploadSplashMedia(file, isVideo ? 'Video' : 'Image');
      if (res.data) {
        setFormMediaUrl(res.data.mediaUrl);
        setFormStorageKey(res.data.storageObjectKey);
        setFormMediaType(res.data.mediaType === 'Video' ? 'Video' : 'Image');
      } else {
        throw new Error(res.message || 'Tải lên media thất bại.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải lên thất bại.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleConfigMediaUpload = async (file: File) => {
    setUploadingConfigMedia(true);
    setError('');
    try {
      const isVideo = file.name.toLowerCase().endsWith('.mp4');
      const res = await uploadSplashMedia(file, isVideo ? 'Video' : 'Image');
      if (res.data) {
        setConfigMediaUrl(res.data.mediaUrl);
        setConfigMediaType(res.data.mediaType === 'Video' ? 'Video' : 'Image');
      } else {
        throw new Error(res.message || 'Tải lên media thất bại.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải lên thất bại.');
    } finally {
      setUploadingConfigMedia(false);
    }
  };

  const handleSaveCampaign = async () => {
    if (!formTitle.trim()) {
      setError('Vui lòng nhập tiêu đề chiến dịch.');
      return;
    }
    if (!formMediaUrl.trim()) {
      setError('Vui lòng tải lên hoặc nhập đường dẫn media.');
      return;
    }
    const startIso = toIsoString(formStartDate);
    const endIso = toIsoString(formEndDate);
    if (!startIso || !endIso) {
      setError('Vui lòng chọn thời gian bắt đầu và kết thúc.');
      return;
    }
    if (new Date(startIso) >= new Date(endIso)) {
      setError('Thời gian kết thúc phải sau thời gian bắt đầu.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload: SaveSplashCampaignPayload = {
        title: formTitle.trim(),
        mediaType: formMediaType,
        mediaUrl: formMediaUrl.trim(),
        thumbnailUrl: formThumbnailUrl.trim() || null,
        storageObjectKey: formStorageKey.trim() || null,
        durationSeconds: Number(formDuration) || 4.5,
        allowSkip: formAllowSkip,
        actionType: formActionType,
        actionTargetKey: formActionKey.trim() || null,
        actionTargetId: formActionId ? Number(formActionId) : null,
        actionExternalUrl: formActionExternalUrl.trim() || null,
        startDate: startIso,
        endDate: endIso,
        priority: Number(formPriority) || 0,
        isActive: formIsActive,
      };

      if (editingCampaign) {
        await updateSplashCampaign(editingCampaign.id, payload);
        setMessage('Đã cập nhật chiến dịch Splash thành công.');
      } else {
        await createSplashCampaign(payload);
        setMessage('Đã tạo mới chiến dịch Splash thành công.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi lưu chiến dịch.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCampaign = async (id: number) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa chiến dịch này không?')) return;
    setBusy(true);
    try {
      await deleteSplashCampaign(id);
      setMessage('Đã xóa chiến dịch Splash.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xóa chiến dịch thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await saveSplashConfig({
        defaultMediaUrl: configMediaUrl.trim() || null,
        defaultMediaType: configMediaType,
        defaultActionType: configActionType,
        defaultActionTargetKey: configActionKey.trim() || null,
        defaultActionTargetId: configActionId ? Number(configActionId) : null,
        frequencyMode: configFrequencyMode,
        isActive: configIsActive,
      });
      setMessage('Đã lưu cấu hình Splash mặc định và tần suất thành công.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu cấu hình thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const actionChoices = useMemo(() => {
    if (!actionOptions) return [];
    switch (formActionType) {
      case 'Product':
        return actionOptions.products ?? [];
      case 'SpecialOffer':
        return actionOptions.specialOffers ?? [];
      case 'StampProgram':
        return actionOptions.stampPrograms ?? [];
      case 'Article':
        return actionOptions.articles ?? actionOptions.articleOptions ?? [];
      case 'InternalRoute':
        return actionOptions.internalRoutes ?? [];
      default:
        return [];
    }
  }, [actionOptions, formActionType]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">
            Chiến dịch Splash Screen & Video
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Quản lý video/ảnh mở đầu ứng dụng di động theo lịch trình chiến dịch và cấu hình mặc định.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            <span>⚙ Cấu hình mặc định & Tần suất</span>
            <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-600 dark:bg-brand-900/30 dark:text-brand-300">
              {configFrequencyMode === 'OncePerDay' ? '1 lần/ngày' : 'Mỗi lần mở'}
            </span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            disabled={busy}
            className="inline-flex items-center justify-center rounded-xl bg-brand-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-600 focus:outline-none"
          >
            + Tạo chiến dịch mới
          </button>
        </div>
      </div>

      {/* Notifications */}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Collapsible Settings Panel: Cấu hình mặc định & Tần suất */}
      {showSettings && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-3 dark:border-gray-800">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                Cấu hình mặc định & Tần suất xem
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Áp dụng chung cho tần suất hiển thị Splash và nội dung thay thế khi không có chiến dịch hẹn giờ nào đang chạy.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              Thu gọn ✕
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Frequency Toggle */}
            <div className="space-y-3 lg:col-span-7">
              <label className="block text-xs font-semibold text-gray-900 dark:text-white">
                Tần suất hiển thị Splash trên Mobile:
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer flex-col rounded-xl border p-3.5 transition ${
                    configFrequencyMode === 'OncePerDay'
                      ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                      : 'border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="frequency"
                      checked={configFrequencyMode === 'OncePerDay'}
                      onChange={() => setConfigFrequencyMode('OncePerDay')}
                      className="text-brand-500"
                    />
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      1 lần / ngày (Khuyên dùng)
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500 leading-relaxed">
                    Khách hàng chỉ xem Splash ở lần mở app đầu tiên trong ngày. Các lần sau vào thẳng Trang chủ.
                  </p>
                </label>

                <label
                  className={`flex cursor-pointer flex-col rounded-xl border p-3.5 transition ${
                    configFrequencyMode === 'EveryLaunch'
                      ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20'
                      : 'border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="frequency"
                      checked={configFrequencyMode === 'EveryLaunch'}
                      onChange={() => setConfigFrequencyMode('EveryLaunch')}
                      className="text-brand-500"
                    />
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      Mỗi lần mở app
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500 leading-relaxed">
                    Hiển thị Splash ở mọi lần mở ứng dụng. Phù hợp các đợt cao điểm chiến dịch lớn (Noel, Tết).
                  </p>
                </label>
              </div>
            </div>

            {/* Default Media */}
            <div className="space-y-3 lg:col-span-5 lg:border-l lg:border-gray-100 lg:pl-6 dark:lg:border-gray-800">
              <label className="block text-xs font-semibold text-gray-900 dark:text-white">
                Media mặc định (khi hết chiến dịch):
              </label>
              <div className="flex items-start gap-3">
                {configMediaUrl && (
                  <div className="relative aspect-[9/12] w-20 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-black">
                    {configMediaType === 'Video' ? (
                      <video
                        src={configMediaUrl}
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={configMediaUrl}
                        alt="Splash mặc định"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  <label className="inline-flex cursor-pointer items-center rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
                    <span>{uploadingConfigMedia ? 'Đang tải lên...' : 'Chọn tệp (MP4/Ảnh)'}</span>
                    <input
                      type="file"
                      accept="image/*,video/mp4"
                      disabled={uploadingConfigMedia || busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleConfigMediaUpload(f);
                      }}
                      className="sr-only"
                    />
                  </label>
                  <p className="text-[11px] text-gray-500">Tỷ lệ khuyến nghị 9:16 (MP4 ≤ 10MB)</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-gray-100 pt-3 dark:border-gray-800">
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={busy}
              className="rounded-xl bg-brand-500 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-600"
            >
              Lưu cấu hình
            </button>
          </div>
        </div>
      )}

      {/* Main Section: Chiến dịch Splash (Hẹn giờ) */}
      <div className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-gray-500">Trạng thái:</span>
          {['all', 'running', 'upcoming', 'ended', 'inactive'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-brand-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              {st === 'all'
                ? 'Tất cả'
                : st === 'running'
                ? 'Đang chạy'
                : st === 'upcoming'
                ? 'Sắp tới'
                : st === 'ended'
                ? 'Đã kết thúc'
                : 'Tạm dừng'}
            </button>
          ))}
        </div>

        {/* Campaign List */}
        {loading ? (
          <div className="rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500 dark:border-gray-800">
            Đang tải danh sách chiến dịch...
          </div>
        ) : campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-800">
            <p className="text-xs text-gray-500">Chưa có chiến dịch Splash nào phù hợp.</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-3 text-xs font-semibold text-brand-500 hover:underline"
            >
              + Bấm vào đây để tạo chiến dịch đầu tiên
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
              >
                <div>
                  {/* Media Thumbnail */}
                  <div className="relative aspect-[9/12] w-full overflow-hidden bg-black">
                    {camp.mediaType === 'Video' ? (
                      <video
                        src={camp.mediaUrl}
                        poster={camp.thumbnailUrl ?? undefined}
                        muted
                        loop
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={camp.mediaUrl}
                        alt={camp.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute left-2.5 top-2.5 flex gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white ${
                          camp.mediaType === 'Video' ? 'bg-purple-600' : 'bg-blue-600'
                        }`}
                      >
                        {camp.mediaType}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          camp.status === 'Running'
                            ? 'bg-emerald-500 text-white'
                            : camp.status === 'Upcoming'
                            ? 'bg-indigo-500 text-white'
                            : camp.status === 'Ended'
                            ? 'bg-gray-500 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {camp.status === 'Running'
                          ? 'Đang chạy'
                          : camp.status === 'Upcoming'
                          ? 'Sắp diễn ra'
                          : camp.status === 'Ended'
                          ? 'Đã kết thúc'
                          : 'Tạm dừng'}
                      </span>
                    </div>
                    <div className="absolute bottom-2.5 right-2.5 rounded-md bg-black/70 px-2 py-0.5 text-[10px] text-white backdrop-blur">
                      ⏱ {camp.durationSeconds}s {camp.allowSkip ? '• Cho phép Skip' : ''}
                    </div>
                  </div>

                  {/* Details */}
                  <div className="p-4 space-y-2">
                    <h3 className="line-clamp-1 text-sm font-bold text-gray-900 dark:text-white">
                      {camp.title}
                    </h3>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 space-y-1">
                      <div>
                        <strong>Hiệu lực:</strong> {formatDisplayDate(camp.startDate)}
                      </div>
                      <div>
                        <strong>Kết thúc:</strong> {formatDisplayDate(camp.endDate)}
                      </div>
                      {camp.actionType !== 'None' && (
                        <div>
                          <strong>Hành động khi bấm:</strong> {camp.actionType}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="border-t border-gray-100 p-3 flex justify-end gap-2 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => openEditModal(camp)}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                  >
                    Chỉnh sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCampaign(camp.id)}
                    className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tạo/Sửa Chiến dịch */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-900 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 dark:border-gray-800">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {editingCampaign ? 'Chỉnh sửa Chiến dịch Splash' : 'Tạo mới Chiến dịch Splash'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Title */}
              <div>
                <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                  Tiêu đề chiến dịch *
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ví dụ: Teaser Noel Choco 2026"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                />
              </div>

              {/* Media Type & Upload */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                    Định dạng Media
                  </label>
                  <select
                    value={formMediaType}
                    onChange={(e) => setFormMediaType(e.target.value as 'Image' | 'Video')}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <option value="Video">Video (MP4 - Khuyên dùng)</option>
                    <option value="Image">Hình ảnh tĩnh</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                    Tải tệp lên (Tỷ lệ 9:16)
                  </label>
                  <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-3 py-2 text-center text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    <span>{uploadingMedia ? 'Đang tải lên...' : 'Chọn file MP4/Ảnh (≤10MB)'}</span>
                    <input
                      type="file"
                      accept="image/*,video/mp4"
                      disabled={uploadingMedia || busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Media URL Input & Live Preview */}
              <div>
                <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                  Đường dẫn Media URL
                </label>
                <input
                  type="text"
                  value={formMediaUrl}
                  onChange={(e) => setFormMediaUrl(e.target.value)}
                  placeholder="https://.../teaser.mp4"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                />
              </div>

              {formMediaUrl && (
                <div className="flex justify-center">
                  <div className="aspect-[9/14] w-36 overflow-hidden rounded-xl border border-gray-300 bg-black">
                    {formMediaType === 'Video' ? (
                      <video
                        src={formMediaUrl}
                        controls
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={formMediaUrl}
                        alt="Preview"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Timing */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                    Thời lượng phát (giây)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="15"
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formAllowSkip}
                      onChange={(e) => setFormAllowSkip(e.target.checked)}
                      className="rounded text-brand-500"
                    />
                    <span className="font-semibold text-gray-700 dark:text-gray-300">
                      Cho phép bấm Bỏ qua (Skip)
                    </span>
                  </label>
                </div>
              </div>

              {/* Date Schedule */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                    Bắt đầu chạy *
                  </label>
                  <input
                    type="datetime-local"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-gray-300">
                    Kết thúc chiến dịch *
                  </label>
                  <input
                    type="datetime-local"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                  />
                </div>
              </div>

              {/* Action On Click */}
              <div className="space-y-2 border-t pt-3 dark:border-gray-800">
                <label className="block font-semibold text-gray-700 dark:text-gray-300">
                  Hành vi khi chạm vào màn hình Splash (CTA)
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={formActionType}
                    onChange={(e) => {
                      setFormActionType(e.target.value);
                      setFormActionId('');
                      setFormActionKey('');
                    }}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <option value="None">Không hành động (Xem xong vào Home)</option>
                    <option value="Product">Mở chi tiết Sản phẩm</option>
                    <option value="SpecialOffer">Mở trang Khuyến mãi / Voucher</option>
                    <option value="StampProgram">Mở chương trình Tích Stamp</option>
                    <option value="Article">Mở Bài viết Blog</option>
                    <option value="InternalRoute">Mở Màn hình nội bộ</option>
                    <option value="ExternalHttps">Liên kết ngoài (HTTPS)</option>
                  </select>

                  {actionChoices.length > 0 && (
                    <select
                      value={formActionId || formActionKey}
                      onChange={(e) => {
                        const val = e.target.value;
                        const match = actionChoices.find(
                          (c) => c.key === val || c.id?.toString() === val,
                        );
                        if (match) {
                          setFormActionId(match.id?.toString() ?? '');
                          setFormActionKey(match.key ?? '');
                        }
                      }}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                    >
                      <option value="">-- Chọn đích đến --</option>
                      {actionChoices.map((c) => (
                        <option key={c.key || c.id} value={c.id?.toString() || c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {formActionType === 'ExternalHttps' && (
                  <input
                    type="url"
                    value={formActionExternalUrl}
                    onChange={(e) => setFormActionExternalUrl(e.target.value)}
                    placeholder="https://example.com/promo"
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
                  />
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-2 border-t pt-4 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveCampaign}
                disabled={busy}
                className="rounded-xl bg-brand-500 px-6 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-600"
              >
                {editingCampaign ? 'Cập nhật' : 'Tạo chiến dịch'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
