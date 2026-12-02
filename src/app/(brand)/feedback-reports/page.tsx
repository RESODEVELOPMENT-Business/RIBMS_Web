'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { SkeletonTable } from '@/components/ui/skeleton-table';
import {
  getFeedbackReports,
  FeedbackReportSummary,
  CustomerReviewItem,
} from '@/services/feedback';
import { getStores, Store } from '@/services/stores';
import { useAuthStore } from '@/store/authStore';
import {
  AlertIcon,
  CheckCircleIcon,
  CloseLineIcon,
  DollarLineIcon,
  PencilIcon,
  PieChartIcon,
  ShootingStarIcon,
  TaskIcon,
} from '@/icons';
import ReportTable, { type ReportTableColumn } from '@/components/sales-dashboard/ReportTable';
import DashboardFilters from '@/components/sales-dashboard/DashboardFilters';

type StoreFeedbackSummaryRow = FeedbackReportSummary['storeSummaries'][number];

type ReviewQuickFilter = 'all' | 'low' | 'vouchers';

interface ParsedAnswerItem {
  questionId?: number;
  questionTitle?: string;
  answer?: string | string[] | null;
}

function parseReviewAnswers(rawJson: string): ParsedAnswerItem[] {
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function FeedbackReportsPage() {
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<FeedbackReportSummary | null>(null);

  const [stores, setStores] = useState<Store[]>([]);
  const [storesLoading, setStoresLoading] = useState<boolean>(true);
  const [selectedStoreId, setSelectedStoreId] = useState<number | undefined>(undefined);
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [reviewFilter, setReviewFilter] = useState<ReviewQuickFilter>('all');

  const [selectedReview, setSelectedReview] = useState<CustomerReviewItem | null>(null);

  const fetchStoresList = useCallback(async () => {
    setStoresLoading(true);
    try {
      const brandId = user?.brandId ? Number(user.brandId) : undefined;
      const res = await getStores(1, 200, brandId);
      const list = res?.data?.items || res?.data || [];
      setStores(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Failed to load stores:', err);
    } finally {
      setStoresLoading(false);
    }
  }, [user?.brandId]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getFeedbackReports({
        storeId: selectedStoreId,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setReportData(res?.data ?? null);
    } catch (err: unknown) {
      console.error('Failed to load feedback reports:', err);
      const msg = err instanceof Error ? err.message : 'Không thể tải báo cáo đánh giá.';
      toast.error(msg);
      setReportData(null);
    } finally {
      setLoading(false);
    }
  }, [selectedStoreId, fromDate, toDate]);

  useEffect(() => {
    void fetchStoresList();
  }, [fetchStoresList]);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    if (!selectedReview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedReview(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReview]);

  const handleResetFilter = () => {
    setSelectedStoreId(undefined);
    setFromDate('');
    setToDate('');
    setReviewFilter('all');
  };

  const recentReviews = useMemo(() => reportData?.recentReviews ?? [], [reportData]);
  const filteredReviews = useMemo(() => {
    if (reviewFilter === 'low') {
      return recentReviews.filter((r) => r.ratingScore <= 3);
    }
    if (reviewFilter === 'vouchers') {
      return recentReviews.filter((r) => Boolean(r.voucherCode));
    }
    return recentReviews;
  }, [recentReviews, reviewFilter]);

  const totalReviews = reportData?.totalReviews ?? 0;
  const averageRating = totalReviews > 0 ? Number(reportData?.averageRating ?? 0).toFixed(1) : '0.0';
  const satisfactionRate = totalReviews > 0 ? reportData?.satisfactionRate ?? 0 : 0;

  const storeSummaryColumns = useMemo<ReportTableColumn<StoreFeedbackSummaryRow>[]>(
    () => [
      {
        key: 'storeName',
        label: 'Cửa hàng',
        align: 'left',
        sticky: true,
        cellClassName: 'font-semibold text-gray-900 dark:text-white',
        render: (s) => s.storeName,
      },
      {
        key: 'totalReviews',
        label: 'Số lượt đánh giá',
        align: 'right',
        cellClassName: 'font-medium tabular-nums',
        render: (s) => s.totalReviews,
      },
      {
        key: 'averageRating',
        label: 'Điểm CSAT',
        align: 'center',
        render: (s) => (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.averageRating >= 4
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : s.averageRating >= 3
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
              }`}
          >
            <ShootingStarIcon className="h-3 w-3" />
            <span>{s.averageRating}</span>
          </span>
        ),
      },
      {
        key: 'satisfactionRate',
        label: 'Tỷ lệ hài lòng',
        align: 'right',
        cellClassName: 'font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums',
        render: (s) => `${s.satisfactionRate}%`,
      },
      {
        key: 'voucherCount',
        label: 'Ưu đãi đã cấp',
        align: 'right',
        cellClassName: 'font-semibold text-brand-600 dark:text-brand-400 tabular-nums',
        render: (s) => s.voucherCount,
      },
    ],
    [],
  );

  const reviewColumns = useMemo<ReportTableColumn<CustomerReviewItem>[]>(
    () => [
      {
        key: 'createdAt',
        label: 'Thời gian',
        align: 'left',
        cellClassName: 'font-mono text-xs tabular-nums text-gray-500 dark:text-gray-400',
        render: (r) => new Date(r.createdAt).toLocaleString('vi-VN'),
      },
      {
        key: 'storeName',
        label: 'Cửa hàng',
        align: 'left',
        sticky: true,
        cellClassName: 'font-medium text-gray-900 dark:text-white',
        render: (r) => r.storeName,
      },
      {
        key: 'customer',
        label: 'Khách hàng',
        align: 'left',
        render: (r) => (
          <>
            <div className="font-medium tabular-nums text-gray-900 dark:text-white">
              {r.customerPhone}
            </div>
            {r.customerName && (
              <div className="text-xs text-gray-500 dark:text-gray-400">{r.customerName}</div>
            )}
          </>
        ),
      },
      {
        key: 'ratingScore',
        label: 'Đánh giá',
        align: 'center',
        render: (r) => (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${r.ratingScore >= 4
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : r.ratingScore === 3
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
              }`}
          >
            {r.ratingScore <= 2 ? (
              <AlertIcon className="h-3 w-3" />
            ) : (
              <ShootingStarIcon className="h-3 w-3" />
            )}
            <span>{r.ratingScore} sao</span>
          </span>
        ),
      },
      {
        key: 'voucherCode',
        label: 'Mã ưu đãi',
        align: 'left',
        render: (r) =>
          r.voucherCode ? (
            <span className="inline-flex rounded-md border border-brand-200 bg-brand-50 px-2 py-0.5 font-mono text-xs font-semibold text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
              {r.voucherCode}
            </span>
          ) : (
            <span className="text-xs text-gray-400">Không có</span>
          ),
      },
      {
        key: 'actions',
        label: 'Chi tiết',
        align: 'right',
        hideable: false,
        render: (r) => (
          <button
            type="button"
            onClick={() => setSelectedReview(r)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-600 transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-gray-700 dark:bg-gray-800 dark:text-brand-400 dark:hover:bg-gray-700"
          >
            Xem câu trả lời
          </button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-gray-200 pb-5 dark:border-gray-800 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
              Customer Experience &amp; CSAT
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Báo cáo Đánh giá &amp; Phản hồi Khách hàng
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Theo dõi điểm hài lòng CSAT, tỷ lệ đánh giá tích cực và chi tiết phản hồi tại từng cửa hàng.
          </p>
        </div>

        <Link
          href="/feedback-settings"
          className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 transition hover:bg-gray-50 active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700 lg:self-auto"
        >
          <PencilIcon className="h-4 w-4 text-brand-500" />
          <span>Cài đặt khảo sát &amp; Quà</span>
        </Link>
      </header>

      {/* Filter Bar */}
      <DashboardFilters
        stores={stores}
        storesLoading={storesLoading}
        selectedStoreId={selectedStoreId ?? ''}
        fromDate={fromDate}
        toDate={toDate}
        allStoresLabel="Tất cả cửa hàng trong Brand"
        datePlaceholder="Tất cả thời gian"
        datePickerId="brand-feedback-reports-date-range"
        onStoreChange={(id) => setSelectedStoreId(id === '' ? undefined : Number(id))}
        onDateRangeChange={(from, to) => {
          setFromDate(from);
          setToDate(to);
        }}
        footerRight={
          selectedStoreId !== undefined ||
            fromDate !== '' ||
            toDate !== '' ||
            reviewFilter !== 'all' ? (
            <button
              type="button"
              onClick={handleResetFilter}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              Đặt lại
            </button>
          ) : undefined
        }
      />

      {/* 4 KPI Summary Cards */}
      {loading && !reportData ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-800/60"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Điểm CSAT trung bình</span>
              <ShootingStarIcon className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
                {averageRating}
              </span>
              <span className="text-xs font-medium text-gray-500">/ 5.0 sao</span>
            </div>
            <div className="mt-2.5 flex items-center gap-1" aria-label={`Điểm ${averageRating} trên 5`}>
              {[1, 2, 3, 4, 5].map((s) => (
                <ShootingStarIcon
                  key={s}
                  className={`h-3.5 w-3.5 ${totalReviews > 0 && s <= Math.round(Number(averageRating))
                      ? 'text-amber-500'
                      : 'text-gray-200 dark:text-gray-700'
                    }`}
                />
              ))}
              <span className="ml-1.5 text-xs text-gray-500 dark:text-gray-400">
                {totalReviews > 0 ? 'Trung bình toàn kỳ' : 'Chưa có đánh giá'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Tổng lượt đánh giá</span>
              <TaskIcon className="h-4 w-4 text-brand-500" />
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
              {totalReviews}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                Tích cực: {reportData?.positiveReviewCount ?? 0}
              </span>
              <span className="text-gray-300 dark:text-gray-700">/</span>
              <span className="text-amber-600 dark:text-amber-400">
                Trung lập: {reportData?.neutralReviewCount ?? 0}
              </span>
              <span className="text-gray-300 dark:text-gray-700">/</span>
              <span className="text-red-600 dark:text-red-400">
                Thấp: {reportData?.negativeReviewCount ?? 0}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Tỷ lệ hài lòng (4-5 sao)</span>
              <PieChartIcon className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
              {satisfactionRate}%
            </div>
            <p className="mt-2.5 text-xs tabular-nums text-gray-500 dark:text-gray-400">
              {reportData?.positiveReviewCount ?? 0} / {totalReviews} lượt đánh giá hài lòng
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-gray-400">
              <span>Ưu đãi khảo sát đã cấp</span>
              <DollarLineIcon className="h-4 w-4 text-brand-500" />
            </div>
            <div className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-white">
              {reportData?.totalVouchersIssued ?? 0}
            </div>
            <p className="mt-2.5 text-xs text-gray-500 dark:text-gray-400">
              Quà tặng &amp; mã ưu đãi phát sau khi gửi phản hồi
            </p>
          </div>
        </div>
      )}

      {/* Store Summaries Table */}
      {reportData?.storeSummaries && reportData.storeSummaries.length > 0 && (
        <section className="space-y-3">
          <ReportTable
            tableId="brand.feedback-reports.stores"
            title="Tổng hợp CSAT theo cửa hàng"
            columns={storeSummaryColumns}
            data={reportData.storeSummaries}
            rowKey={(s) => s.storeId}
          />
        </section>
      )}

      {/* Recent Reviews Section */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Phản hồi chi tiết gần đây
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Tất cả (${recentReviews.length})` },
                {
                  id: 'low',
                  label: `Cần chú ý (${recentReviews.filter((r) => r.ratingScore <= 3).length})`,
                },
                {
                  id: 'vouchers',
                  label: `Có mã ưu đãi (${recentReviews.filter((r) => Boolean(r.voucherCode)).length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReviewFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium tabular-nums transition ${reviewFilter === opt.id
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
            <SkeletonTable rows={6} columns={6} />
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-white px-6 py-12 text-center dark:border-gray-800 dark:bg-gray-900">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {recentReviews.length === 0
                ? 'Chưa có phản hồi nào phù hợp với bộ lọc thời gian và cửa hàng hiện tại.'
                : 'Không có phản hồi nào trong nhóm lọc này.'}
            </p>
            {reviewFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className="mt-3 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                Xem tất cả phản hồi
              </button>
            )}
          </div>
        ) : (
          <ReportTable
            tableId="brand.feedback-reports.responses"
            columns={reviewColumns}
            data={filteredReviews}
            rowKey={(r) => r.id}
          />
        )}
      </section>

      {/* Review Details Modal */}
      {selectedReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedReview(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-modal-title"
            className="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-100 pb-3.5 dark:border-gray-800">
              <div>
                <h3 id="review-modal-title" className="text-base font-semibold text-gray-900 dark:text-white">
                  Chi tiết phản hồi #{selectedReview.id}
                </h3>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {selectedReview.storeName} / {new Date(selectedReview.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={() => setSelectedReview(null)}
                className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
              >
                <CloseLineIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Khách hàng</div>
                <div className="mt-0.5 text-sm font-semibold text-gray-900 dark:text-white">
                  {selectedReview.customerPhone}
                  {selectedReview.customerName ? ` (${selectedReview.customerName})` : ''}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-500 dark:text-gray-400">Điểm đánh giá</div>
                <div className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  <ShootingStarIcon className="h-4 w-4" />
                  <span>{selectedReview.ratingScore} / 5</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Câu trả lời khảo sát
              </h4>

              {(() => {
                const parsedAnswers = parseReviewAnswers(selectedReview.answersJson);
                if (parsedAnswers.length === 0) {
                  return (
                    <p className="rounded-lg border border-dashed border-gray-200 p-4 text-center text-xs text-gray-500 dark:border-gray-800">
                      Không có câu trả lời chi tiết kèm theo.
                    </p>
                  );
                }

                return (
                  <div className="space-y-2">
                    {parsedAnswers.map((ans, idx) => (
                      <div
                        key={idx}
                        className="space-y-1 rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900/60"
                      >
                        <div className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                          {idx + 1}. {ans.questionTitle || `Câu hỏi ${ans.questionId ?? idx + 1}`}
                        </div>
                        <div className="text-xs font-medium text-brand-600 dark:text-brand-400">
                          {Array.isArray(ans.answer)
                            ? ans.answer.join(', ')
                            : ans.answer || 'Chưa trả lời'}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {selectedReview.voucherCode && (
              <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50/60 px-4 py-3 dark:border-brand-800 dark:bg-brand-950/40">
                <div className="flex items-center gap-2 text-xs font-medium text-brand-800 dark:text-brand-300">
                  <CheckCircleIcon className="h-4 w-4" />
                  <span>Mã ưu đãi đã cấp sau khảo sát</span>
                </div>
                <span className="font-mono text-sm font-bold text-brand-700 dark:text-brand-300">
                  {selectedReview.voucherCode}
                </span>
              </div>
            )}

            <div className="flex justify-end border-t border-gray-100 pt-3.5 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
