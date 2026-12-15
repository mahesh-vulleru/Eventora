import React, { useEffect, useState } from 'react';
import { IndianRupee, AlertCircle } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface OrganizerStatsResponse {
  totalEvents: number;
  publishedEvents: number;
  draftEvents: number;
  pendingApprovalEvents: number;
  totalTicketsSold: number;
  totalAttendees: number;
  totalRevenue: number;
  currency?: string;
}

export const TotalRevenueCard: React.FC = () => {
  const [totalRevenue, setTotalRevenue] = useState<number | null>(null);
  const [currency, setCurrency] = useState('INR');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<
          ApiResponse<OrganizerStatsResponse> & Partial<OrganizerStatsResponse>
        >('/organizer/my/stats');
        const payload = response.data.data ?? response.data;
        setTotalRevenue(payload.totalRevenue ?? 0);
        if (payload.currency) setCurrency(payload.currency);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch total revenue');
        setTotalRevenue(0);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  const formatCurrency = (amount: number) => {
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

  if (isLoading) {
    return (
      <div className="glass-card rounded-2xl p-5 animate-pulse">
        <div className="flex items-start justify-between">
          <div>
            <div className="h-3 w-24 bg-slate-800/50 rounded mb-2" />
            <div className="h-8 w-16 bg-slate-800/50 rounded" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/50" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card rounded-2xl p-5 border border-rose-500/30">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">Total Revenue</p>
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

  return (
    <div className="glass-card rounded-2xl p-5 transition-all hover:border-indigo-400/30">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Total Revenue</p>
          <p className="mt-2 text-2xl font-bold text-white">{formatCurrency(totalRevenue ?? 0)}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-300">
          <IndianRupee className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-400">
        Net revenue from captured payments minus refunds
      </p>
    </div>
  );
};