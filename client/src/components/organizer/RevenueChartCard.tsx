import React, { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  TooltipProps,
} from 'recharts';
import { BarChart3, AlertCircle, TrendingUp } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface RevenueDataPoint {
  month: string;
  label: string;
  revenue: number;
}

interface RevenueChartResponse {
  months: RevenueDataPoint[];
}

export const RevenueChartCard: React.FC = () => {
  const [data, setData] = useState<RevenueDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRevenueChart = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<
          ApiResponse<RevenueChartResponse> & Partial<RevenueChartResponse>
        >('/organizer/my/revenue-chart');
        const payload = response.data.data ?? response.data;
        setData(payload.months ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch revenue chart data');
        setData([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchRevenueChart();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const totalRevenue = data.reduce((sum, point) => sum + point.revenue, 0);
  const hasData = data.some((point) => point.revenue !== 0);

  const customTooltip = (props: TooltipProps<number, string>) => {
    const { active, payload, label } = props;
    if (active && payload && payload.length) {
      const value = payload[0].value as number;
      return (
        <div className="bg-slate-900/95 border border-slate-700 rounded-lg p-3 shadow-xl">
          <p className="text-xs font-medium text-slate-300">{label}</p>
          <p className="text-lg font-bold text-white mt-1">{formatCurrency(value)}</p>
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="glass-card rounded-2xl p-6 animate-pulse">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="h-4 w-32 bg-slate-800/50 rounded mb-2" />
            <div className="h-3 w-24 bg-slate-800/50 rounded" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/50" />
        </div>
        <div className="h-64 bg-slate-800/30 rounded-xl" />
        <div className="mt-4 flex items-center gap-4">
          <div className="h-8 w-24 bg-slate-800/50 rounded" />
          <div className="h-8 w-24 bg-slate-800/50 rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card rounded-2xl p-6 border border-rose-500/30">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">Revenue Overview</p>
            <p className="mt-1 text-2xl font-bold text-rose-400">—</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-5 w-5" />
          </div>
        </div>
        <p className="text-sm text-rose-400 mb-4">{error}</p>
        <div className="h-64 bg-slate-800/30 rounded-xl flex items-center justify-center">
          <p className="text-slate-500">Unable to load chart</p>
        </div>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="glass-card rounded-2xl p-6 border border-slate-700/50">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Revenue Overview</p>
            <p className="mt-1 text-2xl font-bold text-white">{formatCurrency(0)}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-700/50 text-slate-400">
            <BarChart3 className="h-5 w-5" />
          </div>
        </div>
        <div className="h-64 bg-slate-800/30 rounded-xl flex items-center justify-center">
          <div className="text-center p-4">
            <BarChart3 className="h-12 w-12 mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400 text-sm">No revenue data for the last 6 months</p>
            <p className="text-slate-500 text-xs mt-1">Revenue will appear here when you receive payments</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            Total: {formatCurrency(totalRevenue)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Revenue Overview</p>
          <p className="mt-1 text-2xl font-bold text-white">{formatCurrency(totalRevenue)}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-300">
          <TrendingUp className="h-5 w-5" />
        </div>
      </div>

      <div className="h-64" style={{ width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={{ stroke: '#1e293b' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => formatCurrency(value).replace('₹', '').trim()}
              width={60}
            />
            <Tooltip content={customTooltip} wrapperStyle={{ pointerEvents: 'none' }} />
            <Legend
              wrapperStyle={{ paddingTop: 10 }}
              formatter={() => 'Net Revenue'}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#revenueGradient)"
              dot={{ fill: '#10b981', strokeWidth: 2, r: 4, stroke: '#064e3b' }}
              activeDot={{ r: 6, fill: '#10b981', stroke: '#064e3b', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
        <span>Last 6 months</span>
        <span className="flex items-center gap-1 text-emerald-400">
          <TrendingUp className="h-3 w-3" />
          Net revenue (payments minus refunds)
        </span>
      </div>
    </div>
  );
};