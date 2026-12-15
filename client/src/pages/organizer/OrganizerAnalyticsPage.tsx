import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BarChart3,
  Info,
  RefreshCw,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface AnalyticsPayload {
  summary: {
    grossRevenue: number;
    refundedAmount: number;
    netRevenue: number;
    ticketsSold: number;
    completedBookings: number;
    currency: string;
  };
  revenueSeries: Array<{ period: string; gross: number; refunded: number; net: number }>;
  salesTrends: Array<{ period: string; tickets: number; bookings: number }>;
  categoryBreakdown: Array<{
    eventId: string;
    eventTitle: string;
    categoryName: string;
    ticketsSold: number;
    revenue: number;
  }>;
  conversion: {
    reliableImpressionTracking: boolean;
    trackedCustomerViews: number;
    completedBookings: number;
    note: string;
  };
  events: Array<{ _id: string; title: string }>;
}

const formatCurrency = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency || 'INR'} ${amount}`;
  }
};

export const OrganizerAnalyticsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [eventId, setEventId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const analyticsQuery = useQuery({
    queryKey: ['organizer-analytics', user?.id, granularity, eventId, fromDate, toDate],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<AnalyticsPayload>>('/organizer/analytics', {
        params: {
          granularity,
          ...(eventId ? { eventId } : {}),
          ...(fromDate ? { from: fromDate } : {}),
          ...(toDate ? { to: toDate } : {}),
        },
      });
      if (!data.data) {
        throw new Error(data.message || 'Analytics data was not returned.');
      }
      return data.data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Analytics &amp; Sales Trends</h1>
        <p className="mt-1 text-sm text-slate-400">
          Monitor verified revenue, ticket sales by category and event, and booking trends over time.
        </p>
      </div>

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to view event analytics.
        </div>
      ) : (
        <>
          <div className="glass-card grid gap-3 rounded-2xl border border-slate-800 p-4 sm:grid-cols-12">
            <select
              value={granularity}
              onChange={(e) => setGranularity(e.target.value as 'daily' | 'weekly' | 'monthly')}
              aria-label="Revenue granularity"
              className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>

            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              aria-label="Filter by event"
              className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">All Events</option>
              {(analyticsQuery.data?.events ?? []).map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            />
          </div>

          {analyticsQuery.isPending ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="glass-card h-24 animate-pulse rounded-2xl bg-slate-900/50" />
                ))}
              </div>
              <div className="glass-card h-72 animate-pulse rounded-2xl bg-slate-900/50" />
            </div>
          ) : analyticsQuery.isError ? (
            <div className="glass-card rounded-2xl border border-rose-500/30 p-6 text-center space-y-3">
              <AlertCircle className="mx-auto h-7 w-7 text-rose-400" aria-hidden="true" />
              <p className="text-sm text-rose-300">{analyticsQuery.error.message}</p>
              <button
                type="button"
                onClick={() => void analyticsQuery.refetch()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            (() => {
              const { summary, revenueSeries, salesTrends, categoryBreakdown, conversion } =
                analyticsQuery.data;

              return (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="glass-card rounded-2xl border border-slate-800 p-4">
                      <p className="text-xs uppercase tracking-wider text-slate-400">
                        Verified Gross Revenue
                      </p>
                      <p className="mt-1 text-2xl font-bold text-white">
                        {formatCurrency(summary.grossRevenue, summary.currency)}
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl border border-slate-800 p-4">
                      <p className="text-xs uppercase tracking-wider text-slate-400">Net Revenue</p>
                      <p className="mt-1 text-2xl font-bold text-emerald-300">
                        {formatCurrency(summary.netRevenue, summary.currency)}
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl border border-slate-800 p-4">
                      <p className="text-xs uppercase tracking-wider text-slate-400">Tickets Sold</p>
                      <p className="mt-1 text-2xl font-bold text-indigo-300">
                        {summary.ticketsSold.toLocaleString()}
                      </p>
                    </div>
                    <div className="glass-card rounded-2xl border border-slate-800 p-4">
                      <p className="text-xs uppercase tracking-wider text-slate-400">
                        Completed Bookings
                      </p>
                      <p className="mt-1 text-2xl font-bold text-white">
                        {summary.completedBookings.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-2">
                    <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <BarChart3 className="h-4 w-4 text-indigo-300" aria-hidden="true" />
                        <h2>Revenue Analytics ({granularity})</h2>
                      </div>
                      {revenueSeries.length === 0 ? (
                        <p className="py-12 text-center text-xs text-slate-400">
                          No verified payment records in this date range.
                        </p>
                      ) : (
                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueSeries}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                              <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
                              <YAxis stroke="#94a3b8" fontSize={11} />
                              <Tooltip />
                              <Area
                                type="monotone"
                                dataKey="net"
                                name="Net Revenue"
                                stroke="#818cf8"
                                fill="#6366f1"
                                fillOpacity={0.2}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </section>

                    <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <TrendingUp className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                        <h2>Ticket Sales Trends ({granularity})</h2>
                      </div>
                      {salesTrends.length === 0 ? (
                        <p className="py-12 text-center text-xs text-slate-400">
                          No confirmed ticket sales in this date range.
                        </p>
                      ) : (
                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={salesTrends}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                              <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
                              <YAxis stroke="#94a3b8" fontSize={11} />
                              <Tooltip />
                              <Bar dataKey="tickets" name="Tickets Sold" fill="#34d399" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Ticket Sales by Category & Event (ORG-33) */}
                  <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Ticket className="h-4 w-4 text-indigo-300" aria-hidden="true" />
                      <h2>Ticket Sales by Category &amp; Event</h2>
                    </div>
                    {categoryBreakdown.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No ticket category sales recorded for the selected filters.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400">
                              <th className="pb-2 font-medium">Event</th>
                              <th className="pb-2 font-medium">Category</th>
                              <th className="pb-2 font-medium">Tickets Sold</th>
                              <th className="pb-2 font-medium">Gross Order Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70 text-slate-200">
                            {categoryBreakdown.map((row) => (
                              <tr key={`${row.eventId}-${row.categoryName}`}>
                                <td className="py-2.5 font-medium text-white">{row.eventTitle}</td>
                                <td className="py-2.5">{row.categoryName}</td>
                                <td className="py-2.5">{row.ticketsSold.toLocaleString()}</td>
                                <td className="py-2.5">
                                  {formatCurrency(row.revenue, summary.currency)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Booking Conversion Honesty Card (ORG-34) */}
                  <section className="glass-card rounded-2xl border border-slate-800 p-5 flex items-start gap-3 text-xs text-slate-300">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="font-semibold text-white">
                        Booking Conversion Analytics (Logged-in Customer Views:{' '}
                        {conversion.trackedCustomerViews} • Completed Bookings:{' '}
                        {conversion.completedBookings})
                      </p>
                      <p className="text-slate-400">{conversion.note}</p>
                    </div>
                  </section>
                </>
              );
            })()
          )}
        </>
      )}
    </div>
  );
};
