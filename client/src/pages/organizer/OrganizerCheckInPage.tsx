import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Percent,
  QrCode,
  Search,
  Users,
} from 'lucide-react';
import { StatCard } from '@/components/shared/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface OrganizerEventItem {
  _id: string;
  title: string;
  startDate?: string;
}

interface CheckInHistoryItem {
  _id: string;
  ticketCode: string;
  attendeeName: string;
  attendeeEmail: string;
  checkedInAt: string;
  eventId?: { _id?: string; title?: string } | string;
}

export const OrganizerCheckInPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canAccess =
    isAuthenticated && hasToken && (user?.role === 'organizer' || user?.role === 'admin');
  const queryClient = useQueryClient();

  const [selectedEventId, setSelectedEventId] = useState('all');
  const [ticketInput, setTicketInput] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [scanResult, setScanResult] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['organizer', 'events'],
    enabled: canAccess,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<OrganizerEventItem[]>>('/organizer/events');
      return data.data ?? [];
    },
  });

  const historyQuery = useQuery({
    queryKey: ['checkin', 'history'],
    enabled: canAccess,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CheckInHistoryItem[]>>('/checkin/history');
      return data.data ?? [];
    },
  });

  const scanMutation = useMutation({
    mutationFn: async (ticketCode: string) => {
      const { data } = await apiClient.post<ApiResponse<CheckInHistoryItem>>('/checkin/scan', {
        ticketCode,
      });
      return data;
    },
    onSuccess: (res) => {
      setScanResult({
        type: 'success',
        message: `${res.message} — ${res.data?.attendeeName ?? res.data?.ticketCode ?? ''}`,
      });
      setTicketInput('');
      queryClient.invalidateQueries({ queryKey: ['checkin', 'history'] });
    },
    onError: (err) => {
      setScanResult({
        type: 'error',
        message: err instanceof Error ? err.message : 'Ticket validation failed.',
      });
    },
  });

  const filteredHistory = useMemo(() => {
    const list = historyQuery.data ?? [];
    const term = historySearch.trim().toLowerCase();
    return list.filter((item) => {
      const evId = typeof item.eventId === 'object' ? item.eventId?._id : item.eventId;
      if (selectedEventId !== 'all' && evId !== selectedEventId) return false;
      return (
        !term ||
        item.ticketCode.toLowerCase().includes(term) ||
        item.attendeeName.toLowerCase().includes(term)
      );
    });
  }, [historyQuery.data, selectedEventId, historySearch]);

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketInput.trim() || scanMutation.isPending) return;
    setScanResult(null);
    scanMutation.mutate(ticketInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">QR Check-In</h1>
          <p className="mt-1 text-sm text-[#5E5A52]">
            Validate attendee QR tickets at the venue gate.
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          aria-label="Select event"
          className="rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-sm text-[#1A1A1A]"
        >
          <option value="all">All Organizer Events</option>
          {(eventsQuery.data ?? []).map((ev) => (
            <option key={ev._id} value={ev._id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Checked-In" value={String(filteredHistory.length)} hint="Verified entries" icon={CheckCircle2} />
        <StatCard label="Active Events" value={String(eventsQuery.data?.length ?? 0)} hint="Managed events" icon={Users} />
        <StatCard label="Gate Status" value={canAccess ? 'Ready' : 'Preview'} hint="POST /api/v1/checkin/scan" icon={QrCode} />
        <StatCard label="Duplicate Guard" value="Atomic" hint="Concurrent scan safe" icon={Percent} />
      </div>

      {/* Scanner / Manual Check-In Panel */}
      <form onSubmit={handleScanSubmit} className="editorial-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#1A1A1A]">Scan or Enter Ticket Code</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={ticketInput}
            onChange={(e) => setTicketInput(e.target.value)}
            placeholder="Enter Ticket ID (e.g. TCK-...) or paste QR payload"
            aria-label="Ticket ID or QR payload"
            className="flex-1 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1B3B2B]"
          />
          <button
            type="submit"
            disabled={!canAccess || scanMutation.isPending || !ticketInput.trim()}
            className="rounded-xl bg-[#1B3B2B] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {scanMutation.isPending ? 'Validating...' : 'Verify & Check In'}
          </button>
        </div>

        {scanResult && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-medium ${
              scanResult.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-rose-300 bg-rose-50 text-rose-800'
            }`}
          >
            {scanResult.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{scanResult.message}</span>
          </div>
        )}
      </form>

      {/* Check-In History */}
      <section className="editorial-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#1A1A1A]">Recent Check-Ins</h2>
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E5A52]" />
            <input
              type="search"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search attendee or ticket..."
              aria-label="Search check-in history"
              className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] py-2 pl-9 pr-3 text-xs text-[#1A1A1A]"
            />
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="text-sm text-[#5E5A52]">No check-in records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DEC9] text-[#5E5A52]">
                  <th className="py-2 pr-4">Ticket Code</th>
                  <th className="py-2 pr-4">Attendee</th>
                  <th className="py-2">Checked In At</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.slice(0, 20).map((item) => (
                  <tr key={item._id} className="border-b border-[#E5DEC9]/60">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[#1B3B2B]">
                      {item.ticketCode}
                    </td>
                    <td className="py-2.5 pr-4 text-[#1A1A1A]">{item.attendeeName}</td>
                    <td className="py-2.5 text-[#5E5A52]">
                      {new Date(item.checkedInAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
