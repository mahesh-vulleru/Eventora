import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, BookingStatus } from '@/types';

interface OrganizerBookingEvent {
  _id: string;
  title: string;
  slug: string;
  startDate?: string;
}

interface OrganizerBookingItem {
  _id: string;
  bookingReference: string;
  status: BookingStatus;
  totalAmount: number;
  currency: string;
  ticketCount: number;
  createdAt: string;
  event: {
    _id: string;
    title: string;
    slug: string;
    startDate?: string;
  } | null;
  customer: {
    _id: string;
    name: string;
    email: string;
  } | null;
  items: Array<{
    ticketTypeName: string;
    quantity: number;
    unitPrice: number;
  }>;
}

interface OrganizerBookingsResponse {
  bookings: OrganizerBookingItem[];
  events: OrganizerBookingEvent[];
}

interface BookingsMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const statusStyles: Record<BookingStatus, string> = {
  confirmed: 'bg-emerald-500/15 text-emerald-300',
  pending: 'bg-amber-500/15 text-amber-300',
  cancelled: 'bg-rose-500/15 text-rose-300',
  refunded: 'bg-indigo-500/15 text-indigo-300',
};

const formatCurrency = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency || 'INR'} ${amount}`;
  }
};

const formatDate = (iso?: string): string => {
  if (!iso) return 'TBA';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
};

export const OrganizerBookingsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [eventId, setEventId] = useState('');
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);

  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const bookingsQuery = useQuery({
    queryKey: ['organizer-bookings', user?.id, eventId, status, searchTerm, page],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<OrganizerBookingsResponse, BookingsMeta>
      >('/organizer/bookings', {
        params: {
          page,
          limit: 15,
          ...(eventId ? { eventId } : {}),
          ...(status ? { status } : {}),
          ...(searchTerm ? { search: searchTerm } : {}),
        },
      });
      if (!data.data) {
        throw new Error(data.message || 'Organizer bookings were not returned.');
      }
      return {
        bookings: data.data.bookings,
        events: data.data.events,
        meta: data.meta ?? { page: 1, limit: 15, total: data.data.bookings.length, totalPages: 1 },
      };
    },
  });

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setPage(1);
    setSearchTerm(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Event Bookings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Track bookings, ticket categories, and payment statuses across your events.
        </p>
      </div>

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to view bookings for your events.
        </div>
      ) : (
        <>
          <form
            onSubmit={handleSearchSubmit}
            className="glass-card grid gap-3 rounded-2xl border border-slate-800 p-4 sm:grid-cols-12"
          >
            <div className="relative sm:col-span-5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by booking ref, customer name, or email..."
                aria-label="Search bookings"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 py-2 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <select
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by event"
              className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">All Events</option>
              {(bookingsQuery.data?.events ?? []).map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
              <option value="refunded">Refunded</option>
            </select>

            <button
              type="submit"
              className="sm:col-span-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              Search
            </button>
          </form>

          {bookingsQuery.isPending ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="glass-card h-20 animate-pulse rounded-2xl bg-slate-900/50" />
              ))}
            </div>
          ) : bookingsQuery.isError ? (
            <div className="glass-card rounded-2xl border border-rose-500/30 p-6 text-center space-y-3">
              <AlertCircle className="mx-auto h-7 w-7 text-rose-400" aria-hidden="true" />
              <p className="text-sm text-rose-300">{bookingsQuery.error.message}</p>
              <button
                type="button"
                onClick={() => void bookingsQuery.refetch()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : bookingsQuery.data.bookings.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No bookings found"
              description={
                eventId || status || searchTerm
                  ? 'No bookings match the selected filters.'
                  : 'Bookings for your events will appear here once customers purchase tickets.'
              }
            />
          ) : (
            <>
              <div className="space-y-3">
                {bookingsQuery.data.bookings.map((booking) => (
                  <article
                    key={booking._id}
                    className="glass-card rounded-2xl border border-slate-800 p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-white">
                            {booking.bookingReference}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusStyles[booking.status]}`}
                          >
                            {booking.status}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-indigo-200">
                          {booking.event?.title ?? 'Unknown Event'}
                        </p>
                        <p className="text-xs text-slate-400">
                          Customer: {booking.customer?.name ?? '—'}{' '}
                          {booking.customer?.email ? `(${booking.customer.email})` : ''}
                        </p>
                      </div>

                      <div className="space-y-1 sm:text-right">
                        <p className="text-base font-bold text-white">
                          {formatCurrency(booking.totalAmount, booking.currency)}
                        </p>
                        <p className="text-xs text-slate-300">
                          {booking.ticketCount} {booking.ticketCount === 1 ? 'ticket' : 'tickets'}
                          {booking.items.length > 0 &&
                            ` • ${booking.items
                              .map((i) => `${i.quantity}× ${i.ticketTypeName}`)
                              .join(', ')}`}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-slate-400 sm:justify-end">
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDate(booking.createdAt)}
                        </p>
                        <Link
                          to={`/organizer/bookings/${encodeURIComponent(booking._id)}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200 sm:justify-end"
                        >
                          View Details
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {bookingsQuery.data.meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-sm">
                  <p className="text-slate-400">
                    Page {bookingsQuery.data.meta.page} of {bookingsQuery.data.meta.totalPages} (
                    {bookingsQuery.data.meta.total} total)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-white hover:border-indigo-400 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={page >= bookingsQuery.data.meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-white hover:border-indigo-400 disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
