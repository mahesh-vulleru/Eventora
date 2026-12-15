import React, { useEffect, useState } from 'react';
import { UserPlus, AlertCircle } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface Registration {
  bookingId: string;
  bookingReference: string;
  attendeeName: string;
  eventName: string;
  ticketType: string;
  registrationDate: string;
  bookingStatus: string;
}

interface RecentRegistrationsResponse {
  registrations: Registration[];
  count: number;
}

export const RecentRegistrationsCard: React.FC = () => {
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRecentRegistrations = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<
          ApiResponse<RecentRegistrationsResponse> & Partial<RecentRegistrationsResponse>
        >('/organizer/my/recent-registrations');
        const payload = response.data.data ?? response.data;
        setRegistrations(payload.registrations ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch recent registrations');
        setRegistrations([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchRecentRegistrations();
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'text-emerald-400 bg-emerald-500/10';
      case 'pending':
        return 'text-amber-400 bg-amber-500/10';
      case 'cancelled':
        return 'text-rose-400 bg-rose-500/10';
      case 'refunded':
        return 'text-slate-400 bg-slate-500/10';
      default:
        return 'text-slate-400 bg-slate-500/10';
    }
  };

  if (isLoading) {
    return (
      <div className="glass-card rounded-2xl p-5 animate-pulse">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="h-3 w-32 bg-slate-800/50 rounded mb-2" />
            <div className="h-5 w-20 bg-slate-800/50 rounded" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/50" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-slate-800/50" />
              <div className="flex-1 space-y-1">
                <div className="h-4 w-3/4 bg-slate-800/50 rounded" />
                <div className="h-3 w-1/2 bg-slate-800/50 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card rounded-2xl p-5 border border-rose-500/30">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">Recent Registrations</p>
            <p className="mt-2 text-2xl font-bold text-rose-400">—</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-rose-400">{error}</p>
      </div>
    );
  }

  if (registrations.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Recent Registrations</p>
            <p className="mt-2 text-2xl font-bold text-white">0</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 text-indigo-300">
            <UserPlus className="h-5 w-5" />
          </div>
        </div>
        <p className="text-xs text-slate-400">No recent registrations</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Recent Registrations</p>
          <p className="mt-2 text-2xl font-bold text-white">{registrations.length}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 text-indigo-300">
          <UserPlus className="h-5 w-5" />
        </div>
      </div>
      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
        {registrations.map((reg) => (
          <div
            key={reg.bookingId}
            className="flex items-start gap-3 p-3 rounded-lg bg-slate-800/30 border border-slate-700/50 hover:border-indigo-400/30 transition-colors"
          >
            <div className="flex-shrink-0 flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-300">
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-white truncate">{reg.attendeeName}</p>
                <span className={`flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(reg.bookingStatus)}`}>
                  {reg.bookingStatus}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                <span className="font-medium text-slate-300">{reg.eventName}</span>
                <span className="mx-1">·</span>
                <span>{reg.ticketType}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                <span>{formatDate(reg.registrationDate)}</span>
                <span className="text-slate-600">Ref:</span>
                <span className="font-mono">{reg.bookingReference}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};