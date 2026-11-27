'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertIcon,
  ArrowRightIcon,
  BoltIcon,
  BoxCubeIcon,
  CalenderIcon,
  ChatIcon,
  CheckCircleIcon,
  CloseLineIcon,
  DocsIcon,
  DollarLineIcon,
  GridIcon,
  GroupIcon,
  PaperPlaneIcon,
  PieChartIcon,
  ShootingStarIcon,
  TaskIcon,
  TimeIcon,
} from '@/icons';
import {
  askHermesOperationsHub,
  CustomerRetentionCohortData,
  getCustomerRetentionCohort,
  getOperationsHubBrief,
  getOperationsHubScheduleDraft,
  HermesChatMetrics,
  submitAssistantFeedback,
  WorkforceScheduleDraftData,
} from '@/services/salesDashboard';
import { getStores } from '@/services/stores';

interface OperationsHubViewProps {
  initialStoreId?: number;
  brandMode?: boolean;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'hermes';
  text: string;
  timestamp: string;
  suggestedQuestions?: string[];
  metrics?: HermesChatMetrics;
  feedbackStatus?: 'positive' | 'negative';
}

interface BriefSummary {
  totalStoresInScope: number;
  storesWithAnomalies: number;
  totalCostVarianceAmount: number;
  incompleteShiftCount: number;
  aiExecutiveSummary?: string;
}

const formatVND = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-gray-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-sm leading-relaxed text-gray-700 dark:text-gray-200">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={idx}
              className="mt-3 mb-1 border-b border-gray-200 pb-1.5 text-sm font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
            >
              {trimmed.slice(4)}
            </h3>
          );
        }
        if (trimmed.startsWith('#### ')) {
          return (
            <h4
              key={idx}
              className="mt-2 mb-0.5 text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400"
            >
              {trimmed.slice(5)}
            </h4>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('+ ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        if (trimmed.startsWith('```')) {
          return null;
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

const INITIAL_HERMES_MESSAGE = `### Xin chào CEO, tôi là Hermes AI Operations Copilot
Tôi kết nối trực tiếp dữ liệu vận hành theo thời gian thực từ 3 phân hệ:
- **Bán hàng & Order (RIBMS)**: Doanh thu, sản lượng đơn theo khung giờ trong ngày.
- **Hàng hóa & Định mức (StoreManager)**: Phiếu nhập hàng, lệnh xuất tiêu hao nguyên liệu và sai lệch BOM.
- **Chấm công & Nhân sự (Workforce)**: Giờ công thực tế, ca thiếu checkout và dự thảo xếp ca theo lưu lượng khách.

Chọn nhanh một kịch bản phân tích ở cột bên phải hoặc đặt câu hỏi trực tiếp bên dưới.`;

const EXECUTIVE_SAMPLE_QUESTIONS = [
  'Hôm nay cửa hàng nào có doanh thu giảm mạnh nhất so với cùng thứ tuần trước?',
  'Phân tích cửa hàng nào có tỷ lệ chi phí nguyên liệu vượt 30% trong 7 ngày qua.',
  'Những khung giờ nào đang có chi phí nhân sự cao so với doanh thu?',
  'Khách thành viên Passion nào có nguy cơ không quay lại trong 30 ngày tới?',
  'Dự báo lượng Robusta cần cung cấp cho các cửa hàng trong 7 ngày tiếp theo.',
];

type QuickIconKey = 'revenue' | 'inventory' | 'shift' | 'retention' | 'forecast' | 'schedule' | 'bom';

const QUICK_PROMPTS: Array<{ key: QuickIconKey; label: string; prompt: string }> = [
  {
    key: 'revenue',
    label: 'Doanh thu giảm so với tuần trước',
    prompt: 'Hôm nay cửa hàng nào có doanh thu giảm mạnh nhất so với cùng thứ tuần trước?',
  },
  {
    key: 'bom',
    label: 'Cost nguyên liệu vượt 30%',
    prompt: 'Phân tích cửa hàng nào có tỷ lệ chi phí nguyên liệu vượt 30% trong 7 ngày qua.',
  },
  {
    key: 'shift',
    label: 'Khung giờ chi phí nhân sự cao',
    prompt: 'Những khung giờ nào đang có chi phí nhân sự cao so với doanh thu?',
  },
  {
    key: 'retention',
    label: 'Thành viên nguy cơ không quay lại',
    prompt: 'Khách thành viên Passion nào có nguy cơ không quay lại trong 30 ngày tới?',
  },
  {
    key: 'forecast',
    label: 'Dự báo lượng Robusta 7 ngày',
    prompt: 'Dự báo lượng Robusta cần cung cấp cho các cửa hàng trong 7 ngày tiếp theo.',
  },
  {
    key: 'schedule',
    label: 'Gợi ý xếp ca sáng / tối',
    prompt: 'Phân tích lượng order theo từng khung giờ trong ngày và gợi ý lịch xếp ca trực sáng tối',
  },
  {
    key: 'inventory',
    label: 'Hàng nhập & lệnh tiêu hao',
    prompt: 'Thống kê lượng hàng hóa: Cửa hàng nào nhập xuống bao nhiêu và dùng bao nhiêu lệnh xuất tiêu hao?',
  },
];

function QuickPromptIcon({ iconKey }: { iconKey: QuickIconKey }) {
  const cls = 'h-4 w-4 shrink-0 text-gray-500 group-hover:text-brand-600 dark:text-gray-400 dark:group-hover:text-brand-400';
  switch (iconKey) {
    case 'revenue':
      return <PieChartIcon className={cls} />;
    case 'bom':
      return <AlertIcon className={cls} />;
    case 'shift':
      return <TimeIcon className={cls} />;
    case 'retention':
      return <ShootingStarIcon className={cls} />;
    case 'forecast':
      return <BoltIcon className={cls} />;
    case 'schedule':
      return <GroupIcon className={cls} />;
    case 'inventory':
      return <BoxCubeIcon className={cls} />;
  }
}

export default function OperationsHubView({ initialStoreId, brandMode = true }: OperationsHubViewProps) {
  const [period, setPeriod] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });
  const [selectedStoreId, setSelectedStoreId] = useState<number | undefined>(initialStoreId);
  const [storeOptions, setStoreOptions] = useState<Array<{ id: number; name: string }>>([]);

  const [brief, setBrief] = useState<BriefSummary | null>(null);
  const [briefLoading, setBriefLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'assistant' | 'schedule-draft' | 'crm-retention'>('assistant');

  const [draftData, setDraftData] = useState<WorkforceScheduleDraftData | null>(null);
  const [draftLoading, setDraftLoading] = useState<boolean>(false);
  const [draftDateFrom, setDraftDateFrom] = useState<string>('');
  const [draftDateTo, setDraftDateTo] = useState<string>('');

  const [cohortData, setCohortData] = useState<CustomerRetentionCohortData | null>(null);
  const [cohortLoading, setCohortLoading] = useState<boolean>(false);
  const [inactivityDays, setInactivityDays] = useState<number>(21);

  const [showPromptRail, setShowPromptRail] = useState<boolean>(true);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'hermes',
      text: INITIAL_HERMES_MESSAGE,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      suggestedQuestions: [
        'Báo cáo tổng quan doanh thu & lượng đơn hôm nay',
        'Phân tích lượng order theo khung giờ và gợi ý xếp ca sáng/tối',
        'Cửa hàng nào nhập bao nhiêu hàng và dùng bao nhiêu lệnh?',
        'Kiểm tra các ca chấm công thiếu checkout & giờ công',
      ],
    },
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLoading, setChatLoading] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  useEffect(() => {
    async function loadStores() {
      try {
        const res = await getStores(1, 200);
        const list = res?.data?.items || res?.data || res?.items || [];
        if (Array.isArray(list)) {
          setStoreOptions(
            list
              .map((s: Record<string, unknown>) => ({
                id: Number(s.id ?? s.Id ?? s.storeId ?? 0),
                name: String(s.name ?? s.Name ?? s.storeName ?? ''),
              }))
              .filter((s) => s.id > 0 && s.name.length > 0),
          );
        }
      } catch (e) {
        console.error('Failed to load stores', e);
      }
    }
    void loadStores();
  }, []);

  const fetchHubData = useCallback(async () => {
    setBriefLoading(true);
    try {
      const briefRes = await getOperationsHubBrief(selectedStoreId, period);
      if (briefRes?.data) {
        setBrief(briefRes.data);
      }
    } catch (err) {
      console.error('Failed to fetch hub brief', err);
    } finally {
      setBriefLoading(false);
    }
  }, [selectedStoreId, period]);

  useEffect(() => {
    void fetchHubData();
  }, [fetchHubData]);

  const fetchScheduleDraft = useCallback(async () => {
    setDraftLoading(true);
    try {
      const storeId = selectedStoreId || (storeOptions.length > 0 ? storeOptions[0].id : undefined);
      const res = await getOperationsHubScheduleDraft(storeId, draftDateFrom || undefined, draftDateTo || undefined);
      if (res?.data) {
        setDraftData(res.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối';
      toast.error(`Không thể tải dự thảo xếp ca: ${msg}`);
    } finally {
      setDraftLoading(false);
    }
  }, [selectedStoreId, storeOptions, draftDateFrom, draftDateTo]);

  const fetchRetentionCohort = useCallback(async () => {
    setCohortLoading(true);
    try {
      const res = await getCustomerRetentionCohort(selectedStoreId, inactivityDays, period);
      if (res?.data) {
        setCohortData(res.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối';
      toast.error(`Không thể tải tập khách hàng CRM: ${msg}`);
    } finally {
      setCohortLoading(false);
    }
  }, [selectedStoreId, inactivityDays, period]);

  useEffect(() => {
    if (activeTab === 'schedule-draft') {
      void fetchScheduleDraft();
    } else if (activeTab === 'crm-retention') {
      void fetchRetentionCohort();
    }
  }, [activeTab, fetchScheduleDraft, fetchRetentionCohort]);

  const handleSendChat = async (questionText?: string) => {
    const q = (questionText || chatInput).trim();
    if (!q || chatLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await askHermesOperationsHub({
        question: q,
        storeId: selectedStoreId,
        period,
      });

      const data = res?.data;
      if (data?.storeId) {
        setSelectedStoreId(data.storeId);
      }
      const hermesMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'hermes',
        text: data?.answer || 'Đã ghi nhận yêu cầu phân tích.',
        suggestedQuestions: data?.suggestedQuestions || [],
        metrics: data?.metrics,
        timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, hermesMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối';
      toast.error(`Lỗi kết nối với Hermes AI: ${msg}`);
    } finally {
      setChatLoading(false);
    }
  };

  const handleFeedback = async (msgId: string, q: string, isPositive: boolean) => {
    try {
      await submitAssistantFeedback({
        messageId: msgId,
        question: q,
        isPositive,
      });
      setChatMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, feedbackStatus: isPositive ? 'positive' : 'negative' } : m)),
      );
      toast.success(
        isPositive
          ? 'Đã lưu đánh giá hữu ích vào bộ nhớ Hermes AI.'
          : 'Đã ghi nhận góp ý để hiệu chỉnh phản hồi sau.',
      );
    } catch {
      toast.error('Không thể gửi phản hồi.');
    }
  };

  const anomalyCount = brief?.storesWithAnomalies ?? 0;
  const incompleteShifts = brief?.incompleteShiftCount ?? 0;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      {/* Executive Header & Scope Controls */}
      <header className="flex flex-col gap-4 border-b border-gray-200 pb-5 dark:border-gray-800 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
              UNI AI Operations Hub
            </h1>
            <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
              Hermes Copilot v2.0
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Trực tuyến
            </span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Trung tâm điều hành hợp nhất dữ liệu Bán hàng (RIBMS), Hàng hóa (StoreManager) và Chấm công (Workforce).
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {brandMode && (
            <div className="min-w-[210px]">
              <label
                htmlFor="ops-hub-store-select"
                className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400"
              >
                Phạm vi cửa hàng
              </label>
              <select
                id="ops-hub-store-select"
                value={selectedStoreId || ''}
                onChange={(e) => setSelectedStoreId(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              >
                <option value="">
                  Tất cả ({brief?.totalStoresInScope ?? storeOptions.length} cửa hàng thương hiệu)
                </option>
                {storeOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="ops-hub-period-input"
              className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400"
            >
              Kỳ đối soát
            </label>
            <input
              id="ops-hub-period-input"
              type="date"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={() => void fetchHubData()}
            disabled={briefLoading}
            className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 transition hover:bg-gray-50 active:scale-[0.98] disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            <BoltIcon className="h-4 w-4 text-brand-500" />
            <span>{briefLoading ? 'Đang đồng bộ...' : 'Đồng bộ'}</span>
          </button>
        </div>
      </header>

      {/* Top 4 Operational KPI Cards */}
      {briefLoading && !brief ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-800/60" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Cửa hàng trong phạm vi</span>
              <GridIcon className="h-4 w-4 text-gray-400" />
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
              {brief?.totalStoresInScope ?? storeOptions.length} cửa hàng
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {selectedStoreId ? 'Đang lọc theo 1 cửa hàng' : 'Phân quyền tự động theo thương hiệu'}
            </p>
          </div>

          <div
            className={`rounded-xl border p-5 ${
              anomalyCount > 0
                ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
                : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Hàng hóa & Sai lệch BOM</span>
              <BoxCubeIcon className={`h-4 w-4 ${anomalyCount > 0 ? 'text-amber-600' : 'text-gray-400'}`} />
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
              {anomalyCount > 0 ? `${anomalyCount} điểm bất thường` : 'Đã đối soát'}
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {brief?.totalCostVarianceAmount
                ? `Chênh lệch định mức: ${formatVND(brief.totalCostVarianceAmount)}`
                : 'Kết nối kho & định mức BOM tự động'}
            </p>
          </div>

          <div
            className={`rounded-xl border p-5 ${
              incompleteShifts > 0
                ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
                : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Chấm công thiếu checkout</span>
              <TimeIcon className={`h-4 w-4 ${incompleteShifts > 0 ? 'text-amber-600' : 'text-gray-400'}`} />
            </div>
            <div
              className={`mt-2.5 text-2xl font-bold tracking-tight ${
                incompleteShifts > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-gray-900 dark:text-white'
              }`}
            >
              {incompleteShifts} ca
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {incompleteShifts > 0 ? 'Cần nhắc quản lý ca hoàn tất' : 'Dữ liệu chấm công đồng bộ'}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Định biên & Xếp ca</span>
              <GroupIcon className="h-4 w-4 text-brand-500" />
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
              {draftData
                ? draftData.totalUnderstaffedSlots > 0
                  ? `Thiếu ${draftData.totalUnderstaffedSlots} khung ca`
                  : 'Đủ định biên'
                : 'Sẵn sàng'}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('schedule-draft')}
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              <span>Xem dự thảo xếp ca tuần tới</span>
              <ArrowRightIcon className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {brief?.aiExecutiveSummary && (
        <div className="flex items-start gap-3 rounded-xl border border-brand-200/80 bg-brand-50/50 px-4 py-3 dark:border-brand-900/50 dark:bg-brand-950/30">
          <DocsIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
          <p className="text-sm leading-relaxed text-gray-800 dark:text-gray-200">{brief.aiExecutiveSummary}</p>
        </div>
      )}

      {/* Workspace Tabs */}
      <nav aria-label="Phân hệ điều hành" className="flex flex-wrap gap-1 border-b border-gray-200 dark:border-gray-800">
        <button
          type="button"
          onClick={() => setActiveTab('assistant')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
            activeTab === 'assistant'
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <ChatIcon className="h-4 w-4" />
          <span>Trợ lý Điều hành AI</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schedule-draft')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
            activeTab === 'schedule-draft'
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <CalenderIcon className="h-4 w-4" />
          <span>Dự thảo Xếp ca (Workforce)</span>
          {draftData && draftData.totalUnderstaffedSlots > 0 && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-900/50 dark:text-red-300">
              Thiếu {draftData.totalUnderstaffedSlots}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('crm-retention')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
            activeTab === 'crm-retention'
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <ShootingStarIcon className="h-4 w-4" />
          <span>Giữ chân Khách &amp; CRM</span>
        </button>
      </nav>

      {/* TAB 1: Asymmetric Two-Column Executive Copilot */}
      {activeTab === 'assistant' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
          {/* Left: Clean Conversation Workspace */}
          <section className="flex h-[calc(100dvh-280px)] min-h-[540px] max-h-[760px] flex-col rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            {/* Copilot Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-3.5 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white">
                  <BoltIcon className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                      Hermes Operations Copilot
                    </h2>
                    <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                      CEO Assistant
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Truy vấn doanh thu, định mức nguyên liệu, tồn kho và lịch ca trực theo thời gian thực
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPromptRail((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 xl:hidden"
                >
                  <TaskIcon className="h-3.5 w-3.5 text-brand-500" />
                  <span>{showPromptRail ? 'Ẩn gợi ý' : 'Thư viện câu hỏi'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatMessages([chatMessages[0]]);
                    toast.success('Đã làm mới phiên hội thoại với Hermes AI.');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  <CloseLineIcon className="h-3.5 w-3.5" />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.sender === 'hermes' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-xs font-bold text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
                      AI
                    </div>
                  )}

                  <div className={`max-w-[85%] space-y-2.5 ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`rounded-xl px-4 py-3.5 text-sm ${
                        msg.sender === 'user'
                          ? 'bg-brand-500 text-white'
                          : 'border border-gray-200 bg-gray-50/70 text-gray-900 dark:border-gray-800 dark:bg-gray-800/70 dark:text-white'
                      }`}
                    >
                      {msg.sender === 'user' ? (
                        <p className="whitespace-pre-line font-medium leading-relaxed">{msg.text}</p>
                      ) : (
                        <MarkdownContent content={msg.text} />
                      )}

                      {msg.metrics && (
                        <div className="mt-3.5 flex flex-wrap gap-2 border-t border-gray-200/80 pt-3 text-xs dark:border-gray-700">
                          {msg.metrics.targetStoreName && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-2.5 py-1 font-medium text-white">
                              <GridIcon className="h-3.5 w-3.5" />
                              <span>{msg.metrics.targetStoreName}</span>
                            </span>
                          )}
                          {msg.metrics.totalOrders !== undefined && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                              <PieChartIcon className="h-3.5 w-3.5 text-brand-500" />
                              <span>{msg.metrics.totalOrders} đơn hàng</span>
                            </span>
                          )}
                          {msg.metrics.totalRevenue !== undefined && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                              <DollarLineIcon className="h-3.5 w-3.5 text-emerald-600" />
                              <span>{formatVND(msg.metrics.totalRevenue)}</span>
                            </span>
                          )}
                          {msg.metrics.totalReceipts !== undefined && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                              <BoxCubeIcon className="h-3.5 w-3.5 text-brand-500" />
                              <span>{msg.metrics.totalReceipts} phiếu nhập</span>
                            </span>
                          )}
                          {msg.metrics.totalUsageOrders !== undefined && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                              <DocsIcon className="h-3.5 w-3.5 text-brand-500" />
                              <span>{msg.metrics.totalUsageOrders} lệnh tiêu hao</span>
                            </span>
                          )}
                          {msg.metrics.recommendedMorningStaff !== undefined && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                              <TimeIcon className="h-3.5 w-3.5 text-amber-600" />
                              <span>Ca sáng: {msg.metrics.recommendedMorningStaff} NV</span>
                            </span>
                          )}
                          {msg.metrics.recommendedEveningStaff !== undefined && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
                              <GroupIcon className="h-3.5 w-3.5 text-brand-500" />
                              <span>Ca tối: {msg.metrics.recommendedEveningStaff} NV</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {msg.sender === 'hermes' && (
                      <div className="space-y-2 pl-1">
                        {msg.suggestedQuestions && msg.suggestedQuestions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.suggestedQuestions.map((sq, sIdx) => (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={() => void handleSendChat(sq)}
                                disabled={chatLoading}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-gray-700 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700 active:scale-[0.99] disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:border-brand-700"
                              >
                                <ArrowRightIcon className="h-3 w-3 shrink-0 text-brand-500" />
                                <span>{sq}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                          <span>{msg.timestamp}</span>
                          <span className="text-gray-300 dark:text-gray-700">/</span>
                          <button
                            type="button"
                            onClick={() => void handleFeedback(msg.id, msg.text, true)}
                            disabled={msg.feedbackStatus !== undefined}
                            className={`inline-flex items-center gap-1 transition hover:text-emerald-600 disabled:cursor-default ${
                              msg.feedbackStatus === 'positive' ? 'font-semibold text-emerald-600' : ''
                            }`}
                          >
                            <CheckCircleIcon className="h-3.5 w-3.5" />
                            <span>Hữu ích</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFeedback(msg.id, msg.text, false)}
                            disabled={msg.feedbackStatus !== undefined}
                            className={`inline-flex items-center gap-1 transition hover:text-red-600 disabled:cursor-default ${
                              msg.feedbackStatus === 'negative' ? 'font-semibold text-red-600' : ''
                            }`}
                          >
                            <CloseLineIcon className="h-3.5 w-3.5" />
                            <span>Chưa đúng</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-xs font-bold text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
                    AI
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 dark:border-gray-800 dark:bg-gray-800">
                    <span className="h-2 w-2 rounded-full bg-brand-500 animate-pulse motion-reduce:animate-none" />
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                      Hermes đang tổng hợp số liệu từ 3 hệ thống...
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Anchored Composer */}
            <div className="border-t border-gray-200 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-gray-900">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendChat();
                }}
                className="flex items-center gap-2.5"
              >
                <label htmlFor="hermes-chat-input" className="sr-only">
                  Nhập câu hỏi gửi Hermes AI
                </label>
                <input
                  id="hermes-chat-input"
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Hỏi Hermes về doanh thu, xếp ca sáng/tối, phiếu nhập kho hoặc khách hàng..."
                  disabled={chatLoading}
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || chatLoading}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Gửi</span>
                  <PaperPlaneIcon className="h-4 w-4" />
                </button>
              </form>
            </div>
          </section>

          {/* Right Rail: Structured Prompt Library (Collapsible on < xl) */}
          <aside
            className={`${
              showPromptRail ? 'block' : 'hidden xl:block'
            } space-y-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900`}
          >
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Phân tích nhanh</h3>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Bấm chọn chủ đề để Hermes truy vấn số liệu ngay
              </p>
              <div className="mt-3 space-y-1.5">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => void handleSendChat(item.prompt)}
                    disabled={chatLoading}
                    className="group flex w-full items-center gap-2.5 rounded-lg border border-gray-200/80 bg-gray-50/50 px-3 py-2 text-left text-xs font-medium text-gray-800 transition hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700 active:scale-[0.99] disabled:opacity-50 dark:border-gray-800 dark:bg-gray-800/50 dark:text-gray-200 dark:hover:border-brand-700"
                  >
                    <QuickPromptIcon iconKey={item.key} />
                    <span className="flex-1 truncate">{item.label}</span>
                    <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4 dark:border-gray-800">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Câu hỏi điều hành mẫu</h3>
              <div className="mt-2.5 space-y-2">
                {EXECUTIVE_SAMPLE_QUESTIONS.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void handleSendChat(q)}
                    disabled={chatLoading}
                    className="group flex w-full items-start justify-between gap-2 rounded-lg border border-transparent bg-gray-50/80 px-3 py-2.5 text-left text-xs leading-relaxed text-gray-700 transition hover:border-gray-200 hover:bg-white hover:text-brand-700 disabled:opacity-50 dark:bg-gray-800/60 dark:text-gray-300 dark:hover:border-gray-700"
                  >
                    <span>{q}</span>
                    <ArrowRightIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400 group-hover:text-brand-500" />
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: Workforce Schedule Draft */}
      {activeTab === 'schedule-draft' && (
        <section className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-5 flex flex-col gap-4 border-b border-gray-100 pb-4 dark:border-gray-800 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Dự thảo Xếp ca &amp; Tải Phục vụ Tuần tới
              </h2>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Mô phỏng phân bổ nhân sự theo đăng ký và kiểm tra khung giờ thiếu định biên.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="draft-from-date" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Từ ngày
                </label>
                <input
                  id="draft-from-date"
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => setDraftDateFrom(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="draft-to-date" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Đến ngày
                </label>
                <input
                  id="draft-to-date"
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => setDraftDateTo(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => void fetchScheduleDraft()}
                disabled={draftLoading}
                className="h-[36px] whitespace-nowrap rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 active:scale-[0.98] disabled:opacity-50"
              >
                {draftLoading ? 'Đang tải...' : 'Tải dự thảo'}
              </button>
            </div>
          </div>

          {draftLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
                ))}
              </div>
              <div className="h-56 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
            </div>
          ) : !draftData ? (
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 px-6 py-12 text-center dark:border-gray-800 dark:bg-gray-800/30">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Chưa có dữ liệu dự thảo cho bộ lọc hiện tại.
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Chọn cửa hàng và khoảng ngày phía trên rồi bấm &quot;Tải dự thảo&quot;.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Cửa hàng áp dụng</div>
                  <div className="mt-1 font-semibold text-gray-900 dark:text-white">{draftData.storeName}</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Kỳ xếp ca</div>
                  <div className="mt-1 font-semibold text-gray-900 dark:text-white">
                    {draftData.dateFrom} / {draftData.dateTo}
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Đăng ký được duyệt</div>
                  <div className="mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    {draftData.proposedApprovedCount} / {draftData.totalRegistrations} ca
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Khung ca thiếu người</div>
                  <div
                    className={`mt-1 font-semibold ${
                      draftData.totalUnderstaffedSlots > 0 ? 'text-red-600' : 'text-gray-900 dark:text-white'
                    }`}
                  >
                    {draftData.totalUnderstaffedSlots} ca
                  </div>
                </div>
              </div>

              {draftData.warnings && draftData.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                  <ul className="list-disc space-y-1 pl-4">
                    {draftData.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                  <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                    <tr>
                      <th className="px-4 py-3">Ngày</th>
                      <th className="px-4 py-3">Ca trực</th>
                      <th className="px-4 py-3">Thời gian</th>
                      <th className="px-4 py-3">Định biên</th>
                      <th className="px-4 py-3">Nhân sự dự kiến</th>
                      <th className="px-4 py-3">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {draftData.slots.map((slot, sIdx) => (
                      <tr key={sIdx} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{slot.workDate}</td>
                        <td className="px-4 py-3">{slot.slotLabel}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {slot.startTime} - {slot.endTime}
                        </td>
                        <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">
                          {slot.allocatedStaffCount} / {slot.requiredStaff} NV
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {slot.assignedEmployees.map((emp) => (
                              <span
                                key={emp.registrationId}
                                className="inline-flex items-center rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                              >
                                {emp.employeeName} ({emp.role})
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {slot.isUnderstaffed ? (
                            <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-900/50 dark:text-red-300">
                              Thiếu {slot.shortfall} NV
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                              Đủ người
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CRM Retention Cohort */}
      {activeTab === 'crm-retention' && (
        <section className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-5 flex flex-col gap-4 border-b border-gray-100 pb-4 dark:border-gray-800 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Tập Khách hàng Rời bỏ &amp; Phân bổ Đối chứng (Retention Cohort)
              </h2>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Lọc khách hàng không phát sinh đơn vượt ngưỡng ngày, tự động loại khách từ chối nhận tin.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="crm-inactivity-select" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                  Số ngày không mua
                </label>
                <select
                  id="crm-inactivity-select"
                  value={inactivityDays}
                  onChange={(e) => setInactivityDays(Number(e.target.value))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value={14}>14 ngày</option>
                  <option value={21}>21 ngày (Khuyến nghị)</option>
                  <option value={30}>30 ngày</option>
                  <option value={60}>60 ngày</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => void fetchRetentionCohort()}
                disabled={cohortLoading}
                className="h-[36px] whitespace-nowrap rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 active:scale-[0.98] disabled:opacity-50"
              >
                {cohortLoading ? 'Đang quét...' : 'Lọc khách hàng'}
              </button>
              <Link
                href="/ai-offers"
                className="inline-flex h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-800 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                <span>Cấu hình AI Offer</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {cohortLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
                ))}
              </div>
              <div className="h-56 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
            </div>
          ) : !cohortData ? (
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 px-6 py-12 text-center dark:border-gray-800 dark:bg-gray-800/30">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Chưa có dữ liệu tập khách hàng.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    Không mua trên {cohortData.inactivityDays} ngày
                  </div>
                  <div className="mt-1 text-xl font-bold text-gray-900 dark:text-white">
                    {cohortData.totalInactiveCustomers} khách
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Bị loại (Từ chối nhận tin)</div>
                  <div className="mt-1 text-xl font-bold text-red-600">{cohortData.excludedNoConsentCount} khách</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Nhóm nhận ưu đãi (Target)</div>
                  <div className="mt-1 text-xl font-bold text-brand-600 dark:text-brand-400">
                    {cohortData.targetGroupCount} khách
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="text-xs text-gray-500 dark:text-gray-400">Nhóm đối chứng (Control)</div>
                  <div className="mt-1 text-xl font-bold text-gray-800 dark:text-gray-200">
                    {cohortData.controlGroupCount} khách
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                  <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                    <tr>
                      <th className="px-4 py-3">Khách hàng</th>
                      <th className="px-4 py-3">Số điện thoại</th>
                      <th className="px-4 py-3">Đơn cuối</th>
                      <th className="px-4 py-3">Số ngày nghỉ</th>
                      <th className="px-4 py-3">Nhận tin tiếp thị</th>
                      <th className="px-4 py-3">Nhóm chiến dịch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {cohortData.sampleCustomers.map((cust) => (
                      <tr key={cust.customerId} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{cust.customerName}</td>
                        <td className="px-4 py-3 font-mono text-xs">{cust.phoneMasked}</td>
                        <td className="px-4 py-3 text-xs">{cust.lastOrderDate}</td>
                        <td className="px-4 py-3 font-semibold text-amber-700 dark:text-amber-400">
                          {cust.daysSinceLastOrder} ngày
                        </td>
                        <td className="px-4 py-3">
                          {cust.hasMarketingConsent ? (
                            <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                              Đã đồng ý
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-900/50 dark:text-red-300">
                              Từ chối
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {cust.assignedGroup === 'Target' ? (
                            <span className="inline-flex rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                              Target (Nhận ưu đãi)
                            </span>
                          ) : cust.assignedGroup === 'Control' ? (
                            <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                              Control (Đối chứng)
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                              Loại khỏi chiến dịch
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
