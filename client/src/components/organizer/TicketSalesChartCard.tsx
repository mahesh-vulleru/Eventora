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
import { Ticket, AlertCircle, TrendingUp } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface TicketSalesDataPoint {
  month: string;
  label: string;
  tickets: number;
}

interface TicketSalesChartResponse {
  months: TicketSalesDataPoint[];
}

export const TicketSalesChartCard: React.FC = () => {
  const [data, setData] = useState<TicketSalesDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTicketSalesChart = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<
          ApiResponse<TicketSalesChartResponse> & Partial<TicketSalesChartResponse>
        >('/organizer/my/ticket-sales-chart');
        const payload = response.data.data ?? response.data;
        setData(payload.months ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch ticket sales chart data');
        setData([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTicketSalesChart();
  }, []);

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('en-IN').format(value);
  };

  const totalTickets = data.reduce((sum, point) => sum + point.tickets, 0);
  const hasData = data.some((point) => point.tickets !== 0);

  const customTooltip = (props: TooltipProps<number, string>) => {
    const { active, payload, label } = props;
    if (active && payload && payload.length) {
      const value = payload[0].value as number;
      return (
        <div className="bg-slate-900/95 border border-slate-700 rounded-lg p-3 shadow-xl">
          <p className="text-xs font-medium text-slate-300">{label}</p>
          <p className="text-lg font-bold text-white mt-1">{formatNumber(value)} tickets</p>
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
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">Ticket Sales</p>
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
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Ticket Sales</p>
            <p className="mt-1 text-2xl font-bold text-white">{formatNumber(0)}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-700/50 text-slate-400">
            <Ticket className="h-5 w-5" />
          </div>
        </div>
        <div className="h-64 bg-slate-800/30 rounded-xl flex items-center justify-center">
          <div className="text-center p-4">
            <Ticket className="h-12 w-12 mx-auto text-slate-600 mb-3" />
            <p className="text-slate-400 text-sm">No ticket sales for the last 6 months</p>
            <p className="text-slate-500 text-xs mt-1">Sales will appear here when you receive bookings</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            Total: {formatNumber(totalTickets)} tickets
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Ticket Sales</p>
          <p className="mt-1 text-2xl font-bold text-white">{formatNumber(totalTickets)}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 text-blue-300">
          <TrendingUp className="h-5 w-5" />
        </div>
      </div>

      <div className="h-64" style={{ width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="ticketSalesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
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
              tickFormatter={(value) => formatNumber(value)}
              width={50}
            />
            <Tooltip content={customTooltip} wrapperStyle={{ pointerEvents: 'none' }} />
            <Legend
              wrapperStyle={{ paddingTop: 10 }}
              formatter={() => 'Tickets Sold'}
            />
            <Area
              type="monotone"
              dataKey="tickets"
              stroke="#3b82f6"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#ticketSalesGradient)"
              dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4, stroke: '#1e3a5f' }}
              activeDot={{ r: 6, fill: '#3b82f6', stroke: '#1e3a5f', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
        <span>Last 6 months</span>
        <span className="flex items-center gap-1 text-blue-400">
          <TrendingUp className="h-3 w-3" />
          Confirmed bookings only
        </span>
      </div>
    </div>
  );
};