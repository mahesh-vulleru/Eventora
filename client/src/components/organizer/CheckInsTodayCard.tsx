import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, QrCode, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CheckInStats {
  checkInsToday: number;
  totalCheckedIn: number;
  totalValidTickets: number;
  windowStart: string;
  windowEnd: string;
  tzOffsetMinutes: number;
}

export const CheckInsTodayCard: React.FC = () => {
  const { user } = useAuth();
  const tzOffsetMinutes = new Date().getTimezoneOffset();

  const statsQuery = useQuery({
    queryKey: ['organizer-checkin-stats', user?.id, tzOffsetMinutes],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CheckInStats>>('/checkin/stats', {
        params: { tzOffsetMinutes },
      });
      if (!data.data) {
        throw new Error(data.message || 'Check-in statistics were not returned.');
      }
      return data.data;
    },
  });

  if (statsQuery.isPending) {
    return (
      <div className="glass-card rounded-2xl p-5 animate-pulse">
        <div className="flex items-start justify-between">
          <div>
            <div className="mb-2 h-3 w-24 rounded bg-slate-800/50" />
            <div className="h-8 w-16 rounded bg-slate-800/50" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/50" />
        </div>
      </div>
    );
  }

  if (statsQuery.isError) {
    return (
      <div className="glass-card rounded-2xl border border-rose-500/30 p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">
              Check-Ins Today
            </p>
            <p className="mt-2 text-2xl font-bold text-rose-400">—</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-xs text-rose-400 line-clamp-1">{statsQuery.error.message}</p>
          <button
            type="button"
            onClick={() => void statsQuery.refetch()}
            aria-label="Retry loading check-in statistics"
            className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-300 hover:text-white"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { checkInsToday, totalCheckedIn, totalValidTickets } = statsQuery.data;

  return (
    <div className="glass-card rounded-2xl p-5 transition-all hover:border-indigo-400/30">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Check-Ins Today
          </p>
          <p className="mt-2 text-2xl font-bold text-white">
            {checkInsToday.toLocaleString()}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-300">
          <QrCode className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-400">
        {totalValidTickets === 0
          ? 'No active tickets issued yet'
          : `${totalCheckedIn.toLocaleString()} of ${totalValidTickets.toLocaleString()} total checked in`}
      </p>
    </div>
  );
};
