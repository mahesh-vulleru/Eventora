import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, CheckCircle2, QrCode, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CheckInHistoryItem {
  _id: string;
  ticketCode: string;
  attendeeName: string;
  attendeeEmail: string;
  checkedInAt: string;
  eventId?: { title: string } | null;
  ticketTypeId?: { name: string } | null;
}

const formatTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
};

export const LiveCheckInFeedCard: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const historyQuery = useQuery({
    queryKey: ['organizer-checkin-feed', user?.id],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CheckInHistoryItem[]>>('/checkin/history');
      if (!data.data) {
        throw new Error(data.message || 'Check-in history was not returned.');
      }
      return data.data.slice(0, 5);
    },
  });

  return (
    <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <QrCode className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          <h2>Recent Gate Check-Ins</h2>
        </div>
        <Link
          to="/organizer/check-in"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
        >
          Open Scanner
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {!canFetch ? (
        <p className="text-xs text-slate-400">
          Sign in as an organizer to monitor live gate check-in activity.
        </p>
      ) : historyQuery.isPending ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-800/50" />
          ))}
        </div>
      ) : historyQuery.isError ? (
        <div className="flex items-center justify-between text-xs text-rose-400">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            {historyQuery.error.message}
          </span>
          <button
            type="button"
            onClick={() => void historyQuery.refetch()}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : historyQuery.data.length === 0 ? (
        <p className="text-xs text-slate-400">
          No attendees checked in yet. Launch the QR Check-In scanner at the venue gate.
        </p>
      ) : (
        <div className="space-y-2">
          {historyQuery.data.map((item) => (
            <div
              key={item._id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{item.attendeeName}</p>
                  <p className="truncate text-slate-400">
                    {item.eventId?.title ?? 'Event'}
                    {item.ticketTypeId?.name ? ` • ${item.ticketTypeId.name}` : ''}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-indigo-300">{item.ticketCode}</p>
                <p className="text-[11px] text-slate-400">{formatTime(item.checkedInAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
