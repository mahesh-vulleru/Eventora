import React, { useEffect, useState } from 'react';
import { BarChart3, AlertCircle, Ticket, Users, IndianRupee, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface EventPerformanceData {
  eventId: string;
  title: string;
  slug: string;
  status: string;
  startDate: string;
  endDate: string;
  ticketsSold: number;
  registeredAttendees: number;
  totalRevenue: number;
}

interface EventPerformanceResponse {
  events: EventPerformanceData[];
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatNumber = (value: number) => {
  return new Intl.NumberFormat('en-IN').format(value);
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'published':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    case 'draft':
      return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    case 'cancelled':
      return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
    default:
      return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
  }
};

export const EventPerformanceCard: React.FC = () => {
  const [data, setData] = useState<EventPerformanceData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEventPerformance = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<
          ApiResponse<EventPerformanceResponse> & Partial<EventPerformanceResponse>
        >('/organizer/my/event-performance');
        const payload = response.data.data ?? response.data;
        setData(payload.events ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch event performance data');
        setData([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchEventPerformance();
  }, []);

  if (isLoading) {
    return (
      <div className="glass-card rounded-2xl p-6 animate-pulse">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="h-4 w-40 bg-slate-800/50 rounded mb-2" />
            <div className="h-3 w-32 bg-slate-800/50 rounded" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/50" />
        </div>
        <div className="space-y-3">
          <div className="h-12 bg-slate-800/30 rounded-xl" />
          <div className="h-12 bg-slate-800/30 rounded-xl" />
          <div className="h-12 bg-slate-800/30 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card rounded-2xl p-6 border border-rose-500/30">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">Event Performance</p>
            <p className="mt-1 text-2xl font-bold text-rose-400">—</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-5 w-5" />
          </div>
        </div>
        <p className="text-sm text-rose-400 mb-4">{error}</p>
        <div className="h-48 bg-slate-800/30 rounded-xl flex items-center justify-center">
          <p className="text-slate-500">Unable to load performance data</p>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-6 border border-slate-700/50">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Event Performance</p>
            <p className="mt-1 text-2xl font-bold text-white">No events</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-700/50 text-slate-400">
            <BarChart3 className="h-5 w-5" />
          </div>
        </div>
        <div className="h-48 bg-slate-800/30 rounded-xl flex items-center justify-center">
          <div className="text-center p-4">
            <BarChart3 className="h-12 w-12 mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400 text-sm">No events found</p>
            <p className="text-slate-500 text-xs mt-1">Create events to see performance comparison</p>
          </div>
        </div>
      </div>
    );
  }

  // Calculate totals
  const totalTicketsSold = data.reduce((sum, e) => sum + e.ticketsSold, 0);
  const totalAttendees = data.reduce((sum, e) => sum + e.registeredAttendees, 0);
  const totalRevenue = data.reduce((sum, e) => sum + e.totalRevenue, 0);

  // Find top performing event
  const topEvent = data.reduce((max, e) => e.ticketsSold > max.ticketsSold ? e : max, data[0]);

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Event Performance</p>
          <p className="mt-1 text-2xl font-bold text-white">{data.length} events</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/20 to-indigo-500/20 text-purple-300">
          <BarChart3 className="h-5 w-5" />
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-800/50 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Ticket className="h-3 w-3" />
            <span>Tickets Sold</span>
          </div>
          <p className="text-xl font-bold text-white">{formatNumber(totalTicketsSold)}</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Users className="h-3 w-3" />
            <span>Attendees</span>
          </div>
          <p className="text-xl font-bold text-white">{formatNumber(totalAttendees)}</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <IndianRupee className="h-3 w-3" />
            <span>Revenue</span>
          </div>
          <p className="text-xl font-bold text-white">{formatCurrency(totalRevenue)}</p>
        </div>
      </div>

      {/* Events table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-medium uppercase tracking-wider text-slate-400 border-b border-slate-700/50">
              <th className="pb-3 pr-4">Event</th>
              <th className="pb-3 pr-4 text-right">Tickets</th>
              <th className="pb-3 pr-4 text-right">Attendees</th>
              <th className="pb-3 pr-4 text-right">Revenue</th>
              <th className="pb-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/30">
            {data.map((event, index) => {
              const isTop = event.eventId === topEvent.eventId;
              const conversionRate = event.ticketsSold > 0
                ? ((event.registeredAttendees / event.ticketsSold) * 100).toFixed(1)
                : '0';
              
              return (
                <tr key={event.eventId} className={isTop ? 'bg-purple-500/5' : 'hover:bg-slate-800/30'}>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      {isTop && <TrendingUp className="h-4 w-4 text-emerald-400" title="Top performer" />}
                      <div>
                        <p className="font-medium text-white">{event.title}</p>
                        <p className="text-xs text-slate-500">/{event.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-right font-medium text-white">
                    {formatNumber(event.ticketsSold)}
                    {isTop && <span className="ml-1 text-emerald-400">↑</span>}
                  </td>
                  <td className="py-3 pr-4 text-right text-slate-300">
                    {formatNumber(event.registeredAttendees)}
                    <span className="text-xs text-slate-500 ml-1">({conversionRate}%)</span>
                  </td>
                  <td className="py-3 pr-4 text-right font-medium text-emerald-400">
                    {formatCurrency(event.totalRevenue)}
                  </td>
                  <td className="py-3 text-right">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(event.status)}`}>
                      {event.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
        <span>Sorted by tickets sold (descending)</span>
        <span className="flex items-center gap-1 text-purple-400">
          <TrendingUp className="h-3 w-3" />
          Top: {topEvent.title}
        </span>
      </div>
    </div>
  );
};