import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Ticket as TicketIcon,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/shared/StatCard';
import { EVENT_IMAGES } from '@/config/eventImages';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CustomerTicketItem {
  _id: string;
  ticketCode: string;
  qrPayload: string;
  attendeeName: string;
  attendeeEmail: string;
  status: 'valid' | 'checked_in' | 'cancelled' | 'refunded';
  createdAt: string;
  eventId?: {
    _id?: string;
    title?: string;
    slug?: string;
    bannerUrl?: string;
    startDate?: string;
    endDate?: string;
    venue?: {
      name?: string;
      city?: string;
      isOnline?: boolean;
    };
  };
  ticketTypeId?: {
    name?: string;
    price?: number;
    currency?: string;
  };
}

const formatDate = (iso?: string): string => {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

const toIcsDate = (iso: string): string =>
  new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

const downloadIcs = (ticket: CustomerTicketItem) => {
  const start = ticket.eventId?.startDate;
  if (!start) return;
  const end =
    ticket.eventId?.endDate ?? new Date(new Date(start).getTime() + 2 * 60 * 60 * 1000).toISOString();
  const title = ticket.eventId?.title ?? 'Eventora Event';
  const venue = ticket.eventId?.venue?.isOnline
    ? 'Online Event'
    : [ticket.eventId?.venue?.name, ticket.eventId?.venue?.city].filter(Boolean).join(', ');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eventora//Tickets//EN',
    'BEGIN:VEVENT',
    `UID:${ticket.ticketCode}@eventora.app`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${title}`,
    `LOCATION:${venue}`,
    `DESCRIPTION:Ticket Code: ${ticket.ticketCode}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${ticket.ticketCode}.ics`;
  link.click();
  URL.revokeObjectURL(url);
};

export const MyTicketsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetch = isAuthenticated && hasToken;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [qrTicket, setQrTicket] = useState<CustomerTicketItem | null>(null);
  const [detailTicket, setDetailTicket] = useState<CustomerTicketItem | null>(null);
  const [nowMs] = useState(() => Date.now());

  const ticketsQuery = useQuery({
    queryKey: ['tickets', 'my'],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CustomerTicketItem[]>>('/tickets/my');
      return data.data ?? [];
    },
  });

  const allTickets = useMemo(() => ticketsQuery.data ?? [], [ticketsQuery.data]);

  const stats = useMemo(() => {
    let upcoming = 0;
    let used = 0;
    let expired = 0;

    for (const t of allTickets) {
      if (t.status === 'checked_in') {
        used += 1;
      } else if (t.status === 'valid') {
        const endMs = t.eventId?.endDate
          ? new Date(t.eventId.endDate).getTime()
          : t.eventId?.startDate
            ? new Date(t.eventId.startDate).getTime()
            : NaN;
        if (!Number.isNaN(endMs) && endMs < nowMs) {
          expired += 1;
        } else {
          upcoming += 1;
        }
      }
    }

    return {
      total: allTickets.length,
      upcoming,
      used,
      expired,
    };
  }, [allTickets, nowMs]);

  const filteredTickets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allTickets.filter((t) => {
      const matchesSearch =
        !term ||
        t.ticketCode.toLowerCase().includes(term) ||
        (t.eventId?.title ?? '').toLowerCase().includes(term);

      if (!matchesSearch) return false;
      if (statusFilter === 'all') return true;
      if (statusFilter === 'used') return t.status === 'checked_in';
      if (statusFilter === 'cancelled') return t.status === 'cancelled' || t.status === 'refunded';

      const endMs = t.eventId?.endDate
        ? new Date(t.eventId.endDate).getTime()
        : t.eventId?.startDate
          ? new Date(t.eventId.startDate).getTime()
          : NaN;
      const isExpired = t.status === 'valid' && !Number.isNaN(endMs) && endMs < nowMs;
      if (statusFilter === 'expired') return isExpired;
      if (statusFilter === 'upcoming') return t.status === 'valid' && !isExpired;
      return true;
    });
  }, [allTickets, search, statusFilter, nowMs]);

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all');

  if (!canFetch) {
    return (
      <div className="editorial-card rounded-2xl p-8 text-center space-y-3">
        <h1 className="text-2xl font-bold text-[#1A1A1A]">My Tickets</h1>
        <p className="text-sm text-[#5E5A52]">
          Sign in with your customer account to view your QR tickets.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1A1A1A]">My Tickets</h1>
        <p className="mt-1 text-sm text-[#5E5A52]">
          Access your QR passes, event details, and calendar exports.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Tickets" value={String(stats.total)} hint="All issued passes" icon={TicketIcon} />
        <StatCard label="Upcoming" value={String(stats.upcoming)} hint="Valid for entry" icon={Calendar} />
        <StatCard label="Used" value={String(stats.used)} hint="Checked in at venue" icon={CheckCircle2} />
        <StatCard label="Expired" value={String(stats.expired)} hint="Past event date" icon={Clock} />
      </div>

      {/* Search & Filters */}
      <div className="editorial-card rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E5A52]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by event name or ticket ID..."
            aria-label="Search tickets"
            className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] py-2 pl-10 pr-4 text-sm text-[#1A1A1A] outline-none focus:border-[#1B3B2B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter tickets"
            className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A] outline-none"
          >
            <option value="all">All Tickets</option>
            <option value="upcoming">Upcoming</option>
            <option value="used">Used</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled / Refunded</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {ticketsQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="editorial-card animate-pulse rounded-2xl p-5 space-y-3">
              <div className="h-4 w-28 rounded bg-[#E5DEC9]/70" />
              <div className="h-6 w-2/3 rounded bg-[#E5DEC9]/70" />
              <div className="h-3 w-1/2 rounded bg-[#E5DEC9]/50" />
            </div>
          ))}
        </div>
      ) : ticketsQuery.isError ? (
        <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
          <p className="text-sm text-rose-700">
            {ticketsQuery.error instanceof Error
              ? ticketsQuery.error.message
              : 'Failed to load tickets.'}
          </p>
          <button
            type="button"
            onClick={() => ticketsQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : filteredTickets.length === 0 ? (
        <EmptyState
          icon={TicketIcon}
          title={hasFilters ? 'No matching tickets' : 'No tickets yet'}
          description={
            hasFilters
              ? 'Try clearing your search or status filter.'
              : 'Your booked event tickets and QR passes will appear here.'
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredTickets.map((ticket) => {
            const eventTitle = ticket.eventId?.title ?? 'Eventora Event';
            const venueLabel = ticket.eventId?.venue?.isOnline
              ? 'Online Event'
              : [ticket.eventId?.venue?.name, ticket.eventId?.venue?.city].filter(Boolean).join(', ') ||
                'Venue TBA';

            return (
              <article key={ticket._id} className="editorial-card overflow-hidden rounded-2xl">
                <div className="aspect-[16/7] w-full overflow-hidden bg-[#13293D]">
                  <img
                    src={ticket.eventId?.bannerUrl || EVENT_IMAGES.fallback}
                    alt={eventTitle}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = EVENT_IMAGES.fallback;
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#1B3B2B]">
                        {ticket.ticketCode}
                      </p>
                      <h3 className="mt-0.5 text-lg font-bold text-[#1A1A1A]">{eventTitle}</h3>
                    </div>
                    <span className="rounded-full bg-[#FAF6EE] border border-[#E5DEC9] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#1A1A1A]">
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-[#5E5A52]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#1B3B2B]" />
                      <span>{formatDate(ticket.eventId?.startDate)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C26D4A]" />
                      <span>{venueLabel}</span>
                    </div>
                    <p>
                      Category: <strong className="text-[#1A1A1A]">{ticket.ticketTypeId?.name ?? 'Standard'}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DEC9]">
                    <button
                      type="button"
                      onClick={() => setQrTicket(ticket)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3B2B] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Show QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTicket(ticket)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-xs font-semibold text-[#1A1A1A]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </button>
                    {ticket.eventId?.startDate && (
                      <button
                        type="button"
                        onClick={() => downloadIcs(ticket)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Add to Calendar
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* QR Modal */}
      {qrTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="editorial-card w-full max-w-sm rounded-2xl p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1A1A1A]">Entry QR Pass</h2>
              <button
                type="button"
                onClick={() => setQrTicket(null)}
                aria-label="Close QR modal"
                className="rounded-lg p-1 text-[#5E5A52] hover:text-[#1A1A1A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm font-semibold text-[#1A1A1A]">
              {qrTicket.eventId?.title ?? 'Eventora Event'}
            </p>
            <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] p-4 font-mono text-xs break-all text-[#1A1A1A]">
              {qrTicket.qrPayload}
            </div>
            <p className="font-mono text-sm font-bold text-[#1B3B2B]">{qrTicket.ticketCode}</p>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="editorial-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1A1A1A]">Ticket Details</h2>
              <button
                type="button"
                onClick={() => setDetailTicket(null)}
                aria-label="Close details modal"
                className="rounded-lg p-1 text-[#5E5A52] hover:text-[#1A1A1A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-[#1A1A1A]">
              <p><strong>Ticket ID:</strong> {detailTicket.ticketCode}</p>
              <p><strong>Event:</strong> {detailTicket.eventId?.title ?? 'Eventora Event'}</p>
              <p><strong>Category:</strong> {detailTicket.ticketTypeId?.name ?? 'Standard'}</p>
              <p><strong>Attendee:</strong> {detailTicket.attendeeName} ({detailTicket.attendeeEmail})</p>
              <p><strong>Status:</strong> <span className="capitalize">{detailTicket.status.replace('_', ' ')}</span></p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
