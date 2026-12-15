import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  IndianRupee,
  Loader2,
  RefreshCw,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface OrganizerRefundItem {
  _id: string;
  amount: number;
  currency: string;
  reason: string;
  providerRefundId: string | null;
  status: 'requested' | 'processing' | 'processed' | 'failed';
  processedAt: string | null;
  createdAt: string;
  bookingReference: string;
  eventTitle: string;
  customer: { name: string; email: string } | null;
  paymentProvider: string;
}

interface PayoutOverviewPayload {
  payoutAccountId: string | null;
  providerStatus: 'connected' | 'not_configured' | 'error';
  summary: {
    grossCaptured: number;
    totalRefunded: number;
    netSettleable: number;
    currency: string;
  };
  providerSettlements: Array<{
    id?: string;
    amount?: number;
    status?: string;
    utr?: string;
    created_at?: number;
  }>;
  recentPayments: Array<{
    _id: string;
    bookingReference: string;
    eventTitle: string;
    provider: string;
    providerPaymentId: string;
    amount: number;
    currency: string;
    status: string;
    createdAt: string;
  }>;
}

const formatCurrency = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency || 'INR'} ${amount}`;
  }
};

export const OrganizerFinancePage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [payoutAccountInput, setPayoutAccountInput] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const payoutsQuery = useQuery({
    queryKey: ['organizer-payouts', user?.id],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<PayoutOverviewPayload>>('/organizer/payouts');
      if (!data.data) throw new Error(data.message || 'Payout overview unavailable.');
      return data.data;
    },
  });

  const refundsQuery = useQuery({
    queryKey: ['organizer-refunds', user?.id],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<OrganizerRefundItem[]>>('/organizer/refunds');
      if (!data.data) throw new Error(data.message || 'Refund requests unavailable.');
      return data.data;
    },
  });

  const processRefundMutation = useMutation({
    mutationFn: async (refundId: string) => {
      const { data } = await apiClient.post<ApiResponse<OrganizerRefundItem>>(
        `/organizer/refunds/${encodeURIComponent(refundId)}/process`
      );
      if (!data.data) throw new Error(data.message || 'Refund processing failed.');
      return data.data;
    },
    onSuccess: async () => {
      setFeedback({ type: 'success', message: 'Refund processed and customer notified.' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-refunds'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-payouts'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-stats'] }),
      ]);
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const savePayoutAccountMutation = useMutation({
    mutationFn: async () => {
      const trimmed = payoutAccountInput.trim();
      if (trimmed.length < 4) {
        throw new Error('Payout account ID must be at least 4 characters.');
      }
      await apiClient.put('/organizer/profile', { payoutAccountId: trimmed });
    },
    onSuccess: async () => {
      setPayoutAccountInput('');
      setFeedback({ type: 'success', message: 'Payout settlement account updated.' });
      await queryClient.invalidateQueries({ queryKey: ['organizer-payouts'] });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const handleDownloadReport = async (): Promise<void> => {
    try {
      setIsExporting(true);
      setFeedback(null);
      const response = await apiClient.get<Blob>('/organizer/financial-reports/export', {
        params: {
          ...(fromDate ? { from: fromDate } : {}),
          ...(toDate ? { to: toDate } : {}),
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'eventora-financial-report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setFeedback({ type: 'success', message: 'Financial revenue report downloaded.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to export financial report.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Refunds, Payouts &amp; Financial Reports</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage refund requests, view settlement status, and download event revenue reports.
        </p>
      </div>

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to manage payouts and refunds.
        </div>
      ) : (
        <>
          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                feedback.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* ORG-38: Financial Reports */}
          <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <IndianRupee className="h-4 w-4 text-indigo-300" aria-hidden="true" />
              <h2>Download Financial Revenue Report (CSV)</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-12">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="Report start date"
                className="sm:col-span-4 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="Report end date"
                className="sm:col-span-4 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white"
              />
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownloadReport()}
                className="sm:col-span-4 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {isExporting ? 'Generating...' : 'Download Revenue CSV'}
              </button>
            </div>
          </section>

          {/* ORG-37: Payouts */}
          <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-base font-semibold text-white">
                <Wallet className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                <h2>Organizer Payouts &amp; Settlements</h2>
              </div>
              {payoutsQuery.data && (
                <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
                  Provider: {payoutsQuery.data.providerStatus.replace('_', ' ')}
                  {payoutsQuery.data.payoutAccountId
                    ? ` • Account ${payoutsQuery.data.payoutAccountId}`
                    : ' • Account not linked'}
                </span>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFeedback(null);
                savePayoutAccountMutation.mutate();
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={payoutAccountInput}
                onChange={(e) => setPayoutAccountInput(e.target.value)}
                placeholder={
                  payoutsQuery.data?.payoutAccountId
                    ? `Current: ${payoutsQuery.data.payoutAccountId} (enter new ID to update)`
                    : 'Link Razorpay Route / Payout Account ID (e.g. acc_...)'
                }
                aria-label="Payout Account ID"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs text-white placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={savePayoutAccountMutation.isPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50"
              >
                {savePayoutAccountMutation.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                Save Payout Account
              </button>
            </form>

            {payoutsQuery.isPending ? (
              <div className="h-24 animate-pulse rounded-xl bg-slate-900/50" />
            ) : payoutsQuery.isError ? (
              <button
                type="button"
                onClick={() => void payoutsQuery.refetch()}
                className="inline-flex items-center gap-1.5 text-xs text-rose-300"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {payoutsQuery.error.message} — Retry
              </button>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <p className="text-xs text-slate-400">Gross Captured</p>
                    <p className="mt-1 text-xl font-bold text-white">
                      {formatCurrency(
                        payoutsQuery.data.summary.grossCaptured,
                        payoutsQuery.data.summary.currency
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <p className="text-xs text-slate-400">Refunds Processed</p>
                    <p className="mt-1 text-xl font-bold text-rose-300">
                      {formatCurrency(
                        payoutsQuery.data.summary.totalRefunded,
                        payoutsQuery.data.summary.currency
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    <p className="text-xs text-slate-400">Net Settleable Balance</p>
                    <p className="mt-1 text-xl font-bold text-emerald-300">
                      {formatCurrency(
                        payoutsQuery.data.summary.netSettleable,
                        payoutsQuery.data.summary.currency
                      )}
                    </p>
                  </div>
                </div>

                {payoutsQuery.data.providerSettlements.length > 0 && (
                  <div className="space-y-2 text-xs">
                    <p className="font-semibold text-slate-300">Razorpay Settlement Records</p>
                    {payoutsQuery.data.providerSettlements.map((s, idx) => (
                      <div
                        key={s.id ?? idx}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2"
                      >
                        <span className="font-mono text-white">{s.id}</span>
                        <span className="capitalize text-slate-300">{s.status}</span>
                        <span className="font-semibold text-emerald-300">
                          {s.amount !== undefined
                            ? formatCurrency(s.amount / 100, payoutsQuery.data.summary.currency)
                            : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>

          {/* ORG-36: Refund Management */}
          <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <RotateCcw className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <h2>Refund Requests</h2>
            </div>

            {refundsQuery.isPending ? (
              <div className="h-24 animate-pulse rounded-xl bg-slate-900/50" />
            ) : refundsQuery.isError ? (
              <p className="text-xs text-rose-400">{refundsQuery.error.message}</p>
            ) : refundsQuery.data.length === 0 ? (
              <p className="text-xs text-slate-400">No refund requests found for your events.</p>
            ) : (
              <div className="space-y-3">
                {refundsQuery.data.map((r) => (
                  <div
                    key={r._id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-white">
                          {r.bookingReference}
                        </span>
                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 capitalize text-slate-200">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-indigo-200">{r.eventTitle}</p>
                      <p className="text-slate-400">
                        {r.customer ? `${r.customer.name} (${r.customer.email})` : 'Customer'}
                        {r.reason ? ` • ${r.reason}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-white">
                        {formatCurrency(r.amount, r.currency)}
                      </span>
                      {(r.status === 'requested' || r.status === 'failed') && (
                        <button
                          type="button"
                          disabled={
                            processRefundMutation.isPending &&
                            processRefundMutation.variables === r._id
                          }
                          onClick={() => processRefundMutation.mutate(r._id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                        >
                          {processRefundMutation.isPending &&
                            processRefundMutation.variables === r._id && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            )}
                          Process Refund
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
