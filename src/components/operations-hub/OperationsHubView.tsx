'use client';

import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'sonner';
import {
  getOperationsHubBrief,
  getOperationsHubFindings,
  getOperationsHubEvidence,
  askHermesOperationsHub,
  getOperationsHubScheduleDraft,
  getCustomerRetentionCohort,
  submitAssistantFeedback,
  OperationsHubFinding,
  OperationsHubEvidence,
  WorkforceScheduleDraftData,
  CustomerRetentionCohortData,
  HermesChatMetrics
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

const formatVND = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

function formatBold(text: string) {
  return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-sm leading-relaxed text-gray-800 dark:text-gray-200">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-base font-bold text-gray-900 dark:text-white mt-3 mb-1 border-b pb-1 dark:border-gray-700">
              {trimmed.replace('### ', '')}
            </h3>
          );
        }
        if (trimmed.startsWith('#### ')) {
          return (
            <h4 key={idx} className="text-sm font-semibold text-blue-700 dark:text-blue-300 mt-2 mb-0.5">
              {trimmed.replace('#### ', '')}
            </h4>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('+ ') || trimmed.startsWith('* ')) {
          const bullet = trimmed.substring(2);
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-blue-500 font-bold">•</span>
              <span dangerouslySetInnerHTML={{ __html: formatBold(bullet) }} />
            </div>
          );
        }
        if (trimmed.startsWith('```')) {
          return null;
        }
        return <p key={idx} dangerouslySetInnerHTML={{ __html: formatBold(trimmed) }} />;
      })}
    </div>
  );
}

export default function OperationsHubView({ initialStoreId, brandMode = true }: OperationsHubViewProps) {
  const [period, setPeriod] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });
  const [selectedStoreId, setSelectedStoreId] = useState<number | undefined>(initialStoreId);

  // Store options for dropdown
  const [storeOptions, setStoreOptions] = useState<Array<{ id: number; name: string }>>([]);

  // Briefing state
  const [brief, setBrief] = useState<{
    totalStoresInScope: number;
    storesWithAnomalies: number;
    totalCostVarianceAmount: number;
    incompleteShiftCount: number;
    aiExecutiveSummary?: string;
  } | null>(null);

  // Active Main Tab
  const [activeTab, setActiveTab] = useState<'assistant' | 'schedule-draft' | 'crm-retention'>('assistant');

  // Schedule Draft state
  const [draftData, setDraftData] = useState<WorkforceScheduleDraftData | null>(null);
  const [draftLoading, setDraftLoading] = useState<boolean>(false);
  const [draftDateFrom, setDraftDateFrom] = useState<string>('');
  const [draftDateTo, setDraftDateTo] = useState<string>('');

  // CRM Retention Cohort state
  const [cohortData, setCohortData] = useState<CustomerRetentionCohortData | null>(null);
  const [cohortLoading, setCohortLoading] = useState<boolean>(false);
  const [inactivityDays, setInactivityDays] = useState<number>(21);

  // Chatbot State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'hermes',
      text: `### 🤖 Xin Chào CEO! Tôi là Hermes AI Operations Copilot
Tôi là trợ lý giám sát & điều hành chuỗi F&B toàn diện của bạn, được kết nối trực tiếp với 3 hệ thống thời gian thực:
- 📈 **Bán Hàng & Order (RIBMS)**: Doanh thu, số lượng đơn theo khung giờ sáng/trưa/chiều/tối.
- 📦 **Hàng Hóa (StoreManager)**: Cửa hàng nhập bao nhiêu phiếu hàng và tạo bao nhiêu lệnh xuất kho tiêu hao nguyên liệu theo định mức.
- 👥 **Chấm Công (Workforce)**: Giờ công thực tế, rà soát ca quên checkout và tự động gợi ý lịch xếp ca thông minh theo lượng khách.

Hãy nhập bất kỳ câu hỏi nào hoặc bấm chọn câu hỏi gợi ý bên dưới để nắm bắt tình hình chuỗi ngay lập tức!`,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      suggestedQuestions: [
        'Báo cáo tổng quan doanh thu & lượng đơn hôm nay',
        'Phân tích lượng order theo khung giờ và gợi ý xếp ca sáng/tối',
        'Cửa hàng nào nhập bao nhiêu hàng và dùng bao nhiêu lệnh?',
        'Kiểm tra các ca chấm công thiếu checkout & giờ công'
      ]
    }
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLoading, setChatLoading] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages, chatLoading]);

  // Load store list
  useEffect(() => {
    async function loadStores() {
      try {
        const res = await getStores(1, 100);
        const list = res?.data?.items || res?.data || res?.items || [];
        if (Array.isArray(list)) {
          setStoreOptions(list.map((s: any) => ({ id: s.id || s.Id, name: s.name || s.Name })));
        }
      } catch (e) {
        console.error('Failed to load stores', e);
      }
    }
    void loadStores();
  }, []);

  // Fetch Hub Data
  const fetchHubData = async () => {
    try {
      const briefRes = await getOperationsHubBrief(selectedStoreId, period);
      if (briefRes?.data) {
        setBrief(briefRes.data);
      }
    } catch (err: any) {
      console.error('Failed to fetch hub brief', err);
    }
  };

  useEffect(() => {
    void fetchHubData();
  }, [period, selectedStoreId]);

  // Schedule Draft fetch
  const fetchScheduleDraft = async () => {
    setDraftLoading(true);
    try {
      const storeId = selectedStoreId || (storeOptions.length > 0 ? storeOptions[0].id : undefined);
      const res = await getOperationsHubScheduleDraft(storeId, draftDateFrom || undefined, draftDateTo || undefined);
      if (res?.data) {
        setDraftData(res.data);
      }
    } catch (err: any) {
      toast.error('Không thể tải dự thảo xếp ca: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setDraftLoading(false);
    }
  };

  // Retention Cohort fetch
  const fetchRetentionCohort = async () => {
    setCohortLoading(true);
    try {
      const res = await getCustomerRetentionCohort(selectedStoreId, inactivityDays, period);
      if (res?.data) {
        setCohortData(res.data);
      }
    } catch (err: any) {
      toast.error('Không thể tải tập khách hàng CRM: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setCohortLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'schedule-draft') {
      void fetchScheduleDraft();
    } else if (activeTab === 'crm-retention') {
      void fetchRetentionCohort();
    }
  }, [activeTab, selectedStoreId, inactivityDays, period]);

  // Send message to Hermes AI
  const handleSendChat = async (questionText?: string) => {
    const q = (questionText || chatInput).trim();
    if (!q || chatLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await askHermesOperationsHub({
        question: q,
        storeId: selectedStoreId,
        period
      });

      const data = res?.data;
      if (data?.storeId) {
        setSelectedStoreId(data.storeId);
      }
      const hermesMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'hermes',
        text: data?.answer || 'Đã ghi nhận yêu cầu của CEO.',
        suggestedQuestions: data?.suggestedQuestions || [],
        metrics: data?.metrics,
        timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages((prev) => [...prev, hermesMsg]);
    } catch (err: any) {
      toast.error('Lỗi kết nối với Hermes AI: ' + (err?.message || 'Lỗi'));
    } finally {
      setChatLoading(false);
    }
  };

  // Feedback self-learning
  const handleFeedback = async (msgId: string, q: string, isPositive: boolean) => {
    try {
      await submitAssistantFeedback({
        messageId: msgId,
        question: q,
        isPositive
      });
      setChatMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, feedbackStatus: isPositive ? 'positive' : 'negative' } : m))
      );
      toast.success(
        isPositive
          ? 'Cảm ơn CEO! Đã lưu đánh giá tích cực vào bộ nhớ học tập của Hermes AI.'
          : 'Đã lưu phản hồi! Hermes AI sẽ tự động điều chỉnh thuật toán cho các câu hỏi sau.'
      );
    } catch {
      toast.error('Không thể gửi phản hồi.');
    }
  };

  const [showSampleBoard, setShowSampleBoard] = useState<boolean>(true);

  const executiveSampleQuestions = [
    'Hôm nay cửa hàng nào có doanh thu giảm mạnh nhất so với cùng thứ tuần trước?',
    'Phân tích cửa hàng nào có tỷ lệ chi phí nguyên liệu vượt 30% trong 7 ngày qua.',
    'Những khung giờ nào đang có chi phí nhân sự cao so với doanh thu?',
    'Khách thành viên Passion nào có nguy cơ không quay lại trong 30 ngày tới?',
    'Dự báo lượng Robusta cần cung cấp cho các cửa hàng trong 7 ngày tiếp theo.'
  ];

  const quickPrompts = [
    {
      icon: '📉',
      label: 'Doanh thu giảm so với tuần trước',
      prompt: 'Hôm nay cửa hàng nào có doanh thu giảm mạnh nhất so với cùng thứ tuần trước?'
    },
    {
      icon: '🧪',
      label: 'Cost nguyên liệu vượt 30%',
      prompt: 'Phân tích cửa hàng nào có tỷ lệ chi phí nguyên liệu vượt 30% trong 7 ngày qua.'
    },
    {
      icon: '⏱️',
      label: 'Khung giờ chi phí nhân sự cao',
      prompt: 'Những khung giờ nào đang có chi phí nhân sự cao so với doanh thu?'
    },
    {
      icon: '🎯',
      label: 'Thành viên nguy cơ không quay lại',
      prompt: 'Khách thành viên Passion nào có nguy cơ không quay lại trong 30 ngày tới?'
    },
    {
      icon: '☕',
      label: 'Dự báo lượng Robusta 7 ngày',
      prompt: 'Dự báo lượng Robusta cần cung cấp cho các cửa hàng trong 7 ngày tiếp theo.'
    },
    {
      icon: '👥',
      label: 'Gợi ý xếp ca sáng / tối',
      prompt: 'Phân tích lượng order theo từng khung giờ trong ngày và gợi ý lịch xếp ca trực sáng tối'
    },
    {
      icon: '📦',
      label: 'Hàng nhập & lệnh tiêu hao',
      prompt: 'Thống kê lượng hàng hóa: Cửa hàng nào nhập xuống bao nhiêu và dùng bao nhiêu lệnh xuất tiêu hao?'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Executive Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b pb-4 dark:border-gray-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
              <span>UNI AI Operations Hub</span>
              <span className="rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm">
                Hermes Chain Copilot v2.0
              </span>
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-950 dark:text-green-300">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse"></span>
              Live Connected
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Trợ lý Vận hành & Phân tích Trực tiếp cho CEO: Bán hàng (RIBMS) • Hàng Hóa (StoreManager) • Chấm Công (Workforce)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {brandMode && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Phạm vi Cửa hàng</label>
              <select
                value={selectedStoreId || ''}
                onChange={(e) => setSelectedStoreId(e.target.value ? Number(e.target.value) : undefined)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              >
                <option value="">Tất cả ({brief?.totalStoresInScope ?? storeOptions.length} cửa hàng thương hiệu)</option>
                {storeOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Kỳ Đối Soát</label>
            <input
              type="date"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />
          </div>

          <button
            onClick={() => void fetchHubData()}
            className="mt-5 rounded-lg bg-gray-100 hover:bg-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            Đồng bộ
          </button>
        </div>
      </div>

      {/* Top 4 Executive KPI Badges */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center justify-between">
            <span>Cửa hàng trong thương hiệu</span>
            <span>🏪</span>
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {brief?.totalStoresInScope ?? storeOptions.length} cửa hàng
          </div>
          <div className="mt-1 text-xs text-gray-500">Phân quyền tự động theo thương hiệu</div>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 shadow-sm dark:border-blue-900/50 dark:bg-blue-950/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400 flex items-center justify-between">
            <span>Hàng hóa & Lệnh xuất nhập</span>
            <span>📦</span>
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-900 dark:text-blue-200">
            Đã đối soát
          </div>
          <div className="mt-1 text-xs text-blue-600 dark:text-blue-400">Tự động kết nối kho & định mức BOM</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center justify-between">
            <span>Chấm công thiếu checkout</span>
            <span>⏱️</span>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-800 dark:text-amber-200">
            {brief?.incompleteShiftCount ?? 0} ca
          </div>
          <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">
            {brief?.incompleteShiftCount ? 'Cần nhắc quản lý ca hoàn tất' : 'Dữ liệu chấm công đồng bộ'}
          </div>
        </div>

        <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-5 shadow-sm dark:border-purple-900/50 dark:bg-purple-950/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-400 flex items-center justify-between">
            <span>Định biên & Xếp ca</span>
            <span>👥</span>
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-900 dark:text-purple-200">
            AI Tối Ưu
          </div>
          <div className="mt-1 text-xs text-purple-600 dark:text-purple-400">Gợi ý 2-3 NV ca sáng / 1 NV ca tối</div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800">
        <button
          onClick={() => setActiveTab('assistant')}
          className={`py-3 px-6 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'assistant'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <span>🤖</span>
          <span>Trợ lý Điều hành AI (CEO Copilot)</span>
        </button>
        <button
          onClick={() => setActiveTab('schedule-draft')}
          className={`py-3 px-6 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'schedule-draft'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <span>👥</span>
          <span>Dự thảo xếp ca tuần tới (Workforce Draft)</span>
          {draftData && draftData.totalUnderstaffedSlots > 0 && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700 dark:bg-red-900/50 dark:text-red-300">
              Thiếu {draftData.totalUnderstaffedSlots} ca
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('crm-retention')}
          className={`py-3 px-6 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'crm-retention'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
          }`}
        >
          <span>🎯</span>
          <span>Giữ chân Khách & CRM (Retention Cohort)</span>
        </button>
      </div>

      {/* TAB 1: Main AI Executive Assistant Chatbot */}
      {activeTab === 'assistant' && (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 flex flex-col h-[750px]">
          {/* Chatbot Header */}
          <div className="border-b border-gray-200 px-6 py-4 dark:border-gray-800 flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/40 rounded-t-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-md text-lg font-bold">
                ⚡
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    Hermes AI Executive Operations Assistant
                  </h3>
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 uppercase">
                    CEO Copilot
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  Nắm toàn bộ doanh thu, order, phân bổ giờ cao điểm, phiếu nhập kho, lệnh xuất và ca chấm công
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowSampleBoard((prev) => !prev)}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-md border border-blue-200/50 dark:border-blue-800/50 transition cursor-pointer"
              >
                <span>📋</span>
                <span>{showSampleBoard ? 'Ẩn câu hỏi mẫu' : 'Hiện câu hỏi mẫu UNI AI'}</span>
              </button>
              <button
                onClick={() => {
                  setChatMessages([chatMessages[0]]);
                  setShowSampleBoard(true);
                  toast.success('Đã làm mới phiên hội thoại với Hermes AI.');
                }}
                className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 flex items-center gap-1"
              >
                🔄 Xóa lịch sử
              </button>
            </div>
          </div>

          {/* Quick-Prompt Question Chips for CEO */}
          <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center gap-2 overflow-x-auto scrollbar-none">
            <span className="text-xs font-medium text-gray-400 shrink-0">Gợi ý cho CEO:</span>
            {quickPrompts.map((item, idx) => (
              <button
                key={idx}
                onClick={() => void handleSendChat(item.prompt)}
                disabled={chatLoading}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-blue-50/80 hover:bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700 transition dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/60 shrink-0 border border-blue-200/50 dark:border-blue-800/50 cursor-pointer"
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* UNI AI Assistant - Sample Question Selector Card (Matches Executive Design) */}
            {showSampleBoard && (
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900/95 transition-all">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 shadow-2xs">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="10" rx="2" />
                        <circle cx="12" cy="5" r="2" />
                        <path d="M12 7v4" />
                        <line x1="8" y1="16" x2="8.01" y2="16" />
                        <line x1="16" y1="16" x2="16.01" y2="16" />
                      </svg>
                    </div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">UNI AI Assistant</h3>
                  </div>
                  <button
                    onClick={() => setShowSampleBoard(false)}
                    className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer px-1.5 py-0.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                    title="Thu gọn bảng câu hỏi mẫu"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Thử chọn một câu hỏi mẫu để tiếp tục thiết kế cách AI sẽ phân tích và trả lời.
                </p>
                <div className="space-y-2.5">
                  {executiveSampleQuestions.map((q, idx) => (
                    <button
                      key={idx}
                      onClick={() => void handleSendChat(q)}
                      disabled={chatLoading}
                      className="w-full flex items-center justify-between px-5 py-3.5 rounded-xl bg-gray-50/90 hover:bg-gray-100 dark:bg-gray-800/60 dark:hover:bg-gray-800 text-left transition-all duration-150 group border border-transparent hover:border-gray-200 dark:hover:border-gray-700 shadow-2xs cursor-pointer"
                    >
                      <span className="text-sm font-medium text-gray-800 dark:text-gray-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 leading-snug">
                        {q}
                      </span>
                      <span className="text-gray-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 text-base font-semibold transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ml-3 shrink-0">
                        ↗
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'hermes' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm font-bold text-sm">
                    AI
                  </div>
                )}

                <div className={`max-w-[85%] space-y-3 ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  {/* Message bubble */}
                  <div
                    className={`rounded-2xl px-5 py-4 text-sm shadow-sm ${
                      msg.sender === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-white border border-gray-200 dark:border-gray-800 dark:bg-gray-800/80 text-gray-900 dark:text-white rounded-tl-none'
                    }`}
                  >
                    {msg.sender === 'user' ? (
                      <p className="whitespace-pre-line font-medium">{msg.text}</p>
                    ) : (
                      <MarkdownContent content={msg.text} />
                    )}

                    {/* Metric Pills if attached */}
                    {msg.metrics && (
                      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700 flex flex-wrap gap-2 text-xs">
                        {msg.metrics.targetStoreName && (
                          <span className="rounded-md bg-blue-600 px-2.5 py-1 text-white font-bold shadow-2xs">
                            🏪 {msg.metrics.targetStoreName}
                          </span>
                        )}
                        {msg.metrics.totalOrders !== undefined && (
                          <span className="rounded-md bg-blue-50 px-2.5 py-1 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-semibold">
                            📈 {msg.metrics.totalOrders} Đơn hàng
                          </span>
                        )}
                        {msg.metrics.totalRevenue !== undefined && (
                          <span className="rounded-md bg-green-50 px-2.5 py-1 text-green-700 dark:bg-green-950 dark:text-green-300 font-semibold">
                            💰 {formatVND(msg.metrics.totalRevenue)}
                          </span>
                        )}
                        {msg.metrics.totalReceipts !== undefined && (
                          <span className="rounded-md bg-purple-50 px-2.5 py-1 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-semibold">
                            📦 {msg.metrics.totalReceipts} Phiếu nhập kho
                          </span>
                        )}
                        {msg.metrics.totalUsageOrders !== undefined && (
                          <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-semibold">
                            📝 {msg.metrics.totalUsageOrders} Lệnh xuất tiêu hao
                          </span>
                        )}
                        {msg.metrics.recommendedMorningStaff !== undefined && (
                          <span className="rounded-md bg-amber-50 px-2.5 py-1 text-amber-700 dark:bg-amber-950 dark:text-amber-300 font-semibold">
                            🌅 Ca sáng: {msg.metrics.recommendedMorningStaff} NV
                          </span>
                        )}
                        {msg.metrics.recommendedEveningStaff !== undefined && (
                          <span className="rounded-md bg-cyan-50 px-2.5 py-1 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300 font-semibold">
                            🌙 Ca tối: {msg.metrics.recommendedEveningStaff} NV đa nhiệm
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Dynamic Follow-up Suggestions & Feedback Row */}
                  {msg.sender === 'hermes' && (
                    <div className="space-y-2 pl-1">
                      {/* Suggested Questions */}
                      {msg.suggestedQuestions && msg.suggestedQuestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.suggestedQuestions.map((sq, sIdx) => (
                            <button
                              key={sIdx}
                              onClick={() => void handleSendChat(sq)}
                              disabled={chatLoading}
                              className="rounded-full border border-gray-300 bg-white hover:bg-gray-50 px-3 py-1 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 transition flex items-center gap-1 shadow-2xs"
                            >
                              <span className="text-blue-500">👉</span>
                              <span>{sq}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Continuous Self-Learning / Feedback Buttons */}
                      <div className="flex items-center gap-4 text-xs text-gray-400 pt-1">
                        <span>{msg.timestamp}</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => void handleFeedback(msg.id, msg.text, true)}
                            disabled={msg.feedbackStatus !== undefined}
                            className={`hover:text-green-600 transition flex items-center gap-1 ${
                              msg.feedbackStatus === 'positive' ? 'text-green-600 font-bold' : ''
                            }`}
                            title="Đánh giá câu trả lời hữu ích"
                          >
                            <span>👍</span>
                            <span>Hữu ích</span>
                          </button>
                          <span className="text-gray-300 dark:text-gray-700">|</span>
                          <button
                            onClick={() => void handleFeedback(msg.id, msg.text, false)}
                            disabled={msg.feedbackStatus !== undefined}
                            className={`hover:text-red-500 transition flex items-center gap-1 ${
                              msg.feedbackStatus === 'negative' ? 'text-red-500 font-bold' : ''
                            }`}
                            title="Góp ý câu trả lời chưa đúng"
                          >
                            <span>👎</span>
                            <span>Chưa đúng</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex gap-3 items-center text-sm text-gray-500 pl-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold text-sm">
                  AI
                </div>
                <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-2xl px-4 py-2.5">
                  <div className="h-2 w-2 rounded-full bg-blue-600 animate-bounce"></div>
                  <div className="h-2 w-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]"></div>
                  <div className="h-2 w-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]"></div>
                  <span className="text-xs text-gray-500 ml-1">Hermes AI đang quét số liệu 3 hệ thống...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div className="border-t border-gray-200 p-4 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/40 rounded-b-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendChat();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Hỏi CEO Copilot về doanh thu, xếp ca sáng/tối, hàng hóa nhập, lệnh xuất tiêu hao..."
                disabled={chatLoading}
                className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || chatLoading}
                className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-1.5"
              >
                <span>Gửi</span>
                <span>🚀</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: Workforce Schedule Draft Matrix */}
      {activeTab === 'schedule-draft' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Dự thảo Xếp ca & Tải Phục vụ Tuần tới (Workforce Draft)
                </h2>
                <p className="text-xs text-gray-500">
                  Mô phỏng tự động phân bổ nhân sự theo đăng ký và kiểm tra giới hạn tải phục vụ.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => setDraftDateFrom(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
                <span className="text-xs text-gray-400">đến</span>
                <input
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => setDraftDateTo(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
                <button
                  onClick={() => void fetchScheduleDraft()}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500"
                >
                  Tải dự thảo
                </button>
              </div>
            </div>

            {draftLoading ? (
              <div className="py-12 text-center text-sm text-gray-500">Đang tải dự thảo xếp ca...</div>
            ) : !draftData ? (
              <div className="py-12 text-center text-sm text-gray-500">
                Chưa có dữ liệu dự thảo. Vui lòng chọn cửa hàng và bấm &quot;Tải dự thảo&quot;.
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Cửa hàng áp dụng</div>
                    <div className="mt-1 font-semibold text-gray-900 dark:text-white">{draftData.storeName}</div>
                  </div>
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Kỳ xếp ca</div>
                    <div className="mt-1 font-semibold text-gray-900 dark:text-white">
                      {draftData.dateFrom} → {draftData.dateTo}
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Đăng ký được duyệt</div>
                    <div className="mt-1 font-semibold text-green-600">
                      {draftData.proposedApprovedCount} / {draftData.totalRegistrations} ca
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Khung ca thiếu người</div>
                    <div
                      className={`mt-1 font-semibold ${
                        draftData.totalUnderstaffedSlots > 0 ? 'text-red-600' : 'text-gray-900 dark:text-white'
                      }`}
                    >
                      {draftData.totalUnderstaffedSlots} ca
                    </div>
                  </div>
                </div>

                {/* Slots Grid */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                    <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      <tr>
                        <th className="px-4 py-3">Ngày</th>
                        <th className="px-4 py-3">Ca trực</th>
                        <th className="px-4 py-3">Thời gian</th>
                        <th className="px-4 py-3">Định biên / Phân bổ</th>
                        <th className="px-4 py-3">Nhân sự dự kiến</th>
                        <th className="px-4 py-3">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                      {draftData.slots.map((slot, sIdx) => (
                        <tr key={sIdx} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{slot.workDate}</td>
                          <td className="px-4 py-3">{slot.slotLabel}</td>
                          <td className="px-4 py-3 text-xs text-gray-500">
                            {slot.startTime} - {slot.endTime}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {slot.allocatedStaffCount} / {slot.requiredStaff} NV
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {slot.assignedEmployees.map((emp) => (
                                <span
                                  key={emp.registrationId}
                                  className="inline-flex items-center rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                                >
                                  {emp.employeeName} ({emp.role})
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {slot.isUnderstaffed ? (
                              <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:bg-red-900/50 dark:text-red-300">
                                Thiếu {slot.shortfall} NV
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900/50 dark:text-green-300">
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
          </div>
        </div>
      )}

      {/* TAB 3: CRM Customer Retention Cohort */}
      {activeTab === 'crm-retention' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Tập Khách Hàng Rời Bỏ & Nhóm Nhận Ưu Đãi (A/B Retention Cohort)
                </h2>
                <p className="text-xs text-gray-500">
                  Lọc khách hàng không phát sinh đơn quá 21 ngày, tự động loại trừ khách chưa đồng ý nhận tin nhắn tiếp thị.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-xs text-gray-500">Số ngày không mua:</label>
                <select
                  value={inactivityDays}
                  onChange={(e) => setInactivityDays(Number(e.target.value))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value={14}>14 ngày</option>
                  <option value={21}>21 ngày (Khuyến nghị)</option>
                  <option value={30}>30 ngày</option>
                  <option value={60}>60 ngày</option>
                </select>
                <button
                  onClick={() => void fetchRetentionCohort()}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500"
                >
                  Lọc khách hàng
                </button>
              </div>
            </div>

            {cohortLoading ? (
              <div className="py-12 text-center text-sm text-gray-500">Đang quét dữ liệu khách hàng CRM...</div>
            ) : !cohortData ? (
              <div className="py-12 text-center text-sm text-gray-500">Chưa có dữ liệu tập khách hàng.</div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Khách không mua &gt;{cohortData.inactivityDays} ngày</div>
                    <div className="mt-1 text-xl font-bold text-gray-900 dark:text-white">
                      {cohortData.totalInactiveCustomers} khách
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Bị loại (Từ chối nhận tin)</div>
                    <div className="mt-1 text-xl font-bold text-red-600">
                      {cohortData.excludedNoConsentCount} khách
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Nhóm nhận ưu đãi (Target 80%)</div>
                    <div className="mt-1 text-xl font-bold text-blue-600">
                      {cohortData.targetGroupCount} khách
                    </div>
                  </div>
                  <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                    <div className="text-xs text-gray-500">Nhóm đối chứng (Control 20%)</div>
                    <div className="mt-1 text-xl font-bold text-indigo-600">
                      {cohortData.controlGroupCount} khách
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                    <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      <tr>
                        <th className="px-4 py-3">Khách hàng</th>
                        <th className="px-4 py-3">Số điện thoại</th>
                        <th className="px-4 py-3">Đơn cuối</th>
                        <th className="px-4 py-3">Ngày chưa mua</th>
                        <th className="px-4 py-3">Đồng ý nhận tin</th>
                        <th className="px-4 py-3">Phân bổ chiến dịch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                      {cohortData.sampleCustomers.map((cust) => (
                        <tr key={cust.customerId} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{cust.customerName}</td>
                          <td className="px-4 py-3 font-mono text-xs">{cust.phoneMasked}</td>
                          <td className="px-4 py-3 text-xs">{cust.lastOrderDate}</td>
                          <td className="px-4 py-3 font-semibold text-amber-600">{cust.daysSinceLastOrder} ngày</td>
                          <td className="px-4 py-3">
                            {cust.hasMarketingConsent ? (
                              <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800 dark:bg-green-900/50 dark:text-green-300">
                                Đã đồng ý
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800 dark:bg-red-900/50 dark:text-red-300">
                                Đã rút / Từ chối
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {cust.assignedGroup === 'Target' ? (
                              <span className="inline-flex rounded-md bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">
                                Nhóm nhận ưu đãi (Target)
                              </span>
                            ) : cust.assignedGroup === 'Control' ? (
                              <span className="inline-flex rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300">
                                Nhóm đối chứng (Control)
                              </span>
                            ) : (
                              <span className="inline-flex rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-400">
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
          </div>
        </div>
      )}
    </div>
  );
}
