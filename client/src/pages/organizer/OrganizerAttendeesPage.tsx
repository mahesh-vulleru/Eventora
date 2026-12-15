import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Ticket,
  Users,
} from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface AttendeeEventOption {
  _id: string;
  title: string;
}

interface AttendeeCategoryOption {
  _id: string;
  name: string;
  eventId: string;
}

interface AttendeeRecord {
  _id: string;
  ticketCode: string;
  attendeeName: string;
  attendeeEmail: string;
  status: 'valid' | 'checked_in' | 'cancelled' | 'expired';
  checkedInAt: string | null;
  createdAt: string;
  event: { _id: string; title: string; slug: string } | null;
  ticketCategory: { _id: string; name: string } | null;
  booking: { _id: string; bookingReference: string; status: string } | null;
}

interface AttendeesPayload {
  attendees: AttendeeRecord[];
  events: AttendeeEventOption[];
  ticketCategories: AttendeeCategoryOption[];
}

interface AttendeesMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const ticketStatusStyles: Record<AttendeeRecord['status'], string> = {
  valid: 'bg-indigo-500/15 text-indigo-200',
  checked_in: 'bg-emerald-500/15 text-emerald-300',
  cancelled: 'bg-rose-500/15 text-rose-300',
  expired: 'bg-slate-600/20 text-slate-300',
};

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
};

export const OrganizerAttendeesPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [eventId, setEventId] = useState('');
  const [ticketTypeId, setTicketTypeId] = useState('');
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const attendeesQuery = useQuery({
    queryKey: ['organizer-attendees', user?.id, eventId, ticketTypeId, status, searchTerm, page],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<AttendeesPayload, AttendeesMeta>>(
        '/organizer/attendees',
        {
          params: {
            page,
            limit: 20,
            ...(eventId ? { eventId } : {}),
            ...(ticketTypeId ? { ticketTypeId } : {}),
            ...(status ? { status } : {}),
            ...(searchTerm ? { search: searchTerm } : {}),
          },
        }
      );
      if (!data.data) {
        throw new Error(data.message || 'Attendee records were not returned.');
      }
      return {
        attendees: data.data.attendees,
        events: data.data.events,
        ticketCategories: data.data.ticketCategories,
        meta: data.meta ?? {
          page: 1,
          limit: 20,
          total: data.data.attendees.length,
          totalPages: 1,
        },
      };
    },
  });

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setPage(1);
    setSearchTerm(searchInput.trim());
  };

  const handleExportCsv = async (): Promise<void> => {
    try {
      setIsExporting(true);
      setExportError(null);
      const response = await apiClient.get<Blob>('/organizer/attendees/export', {
        params: {
          ...(eventId ? { eventId } : {}),
          ...(ticketTypeId ? { ticketTypeId } : {}),
          ...(status ? { status } : {}),
          ...(searchTerm ? { search: searchTerm } : {}),
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'eventora-attendees.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export attendees CSV.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Attendees</h1>
          <p className="mt-1 text-sm text-slate-400">
            View and search authorized attendee records by event, ticket category, or ticket reference.
          </p>
        </div>
        {canFetch && (
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-2 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {isExporting ? 'Exporting...' : 'Export CSV'}
          </button>
        )}
      </div>

      {exportError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{exportError}</span>
        </div>
      )}

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to view attendees for your events.
        </div>
      ) : (
        <>
          <form
            onSubmit={handleSearchSubmit}
            className="glass-card grid gap-3 rounded-2xl border border-slate-800 p-4 sm:grid-cols-12"
          >
            <div className="relative sm:col-span-4">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, email, ticket or booking ref..."
                aria-label="Search attendees"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 py-2 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <select
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value);
                setTicketTypeId('');
                setPage(1);
              }}
              aria-label="Filter by event"
              className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">All Events</option>
              {(attendeesQuery.data?.events ?? []).map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title}
                </option>
              ))}
            </select>

            <select
              value={ticketTypeId}
              onChange={(e) => {
                setTicketTypeId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by ticket category"
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">All Categories</option>
              {(attendeesQuery.data?.ticketCategories ?? []).map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by ticket status"
              className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="valid">Valid</option>
              <option value="checked_in">Checked In</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
            </select>

            <button
              type="submit"
              className="sm:col-span-1 rounded-xl bg-indigo-500 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              Go
            </button>
          </form>

          {attendeesQuery.isPending ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="glass-card h-20 animate-pulse rounded-2xl bg-slate-900/50" />
              ))}
            </div>
          ) : attendeesQuery.isError ? (
            <div className="glass-card rounded-2xl border border-rose-500/30 p-6 text-center space-y-3">
              <AlertCircle className="mx-auto h-7 w-7 text-rose-400" aria-hidden="true" />
              <p className="text-sm text-rose-300">{attendeesQuery.error.message}</p>
              <button
                type="button"
                onClick={() => void attendeesQuery.refetch()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : attendeesQuery.data.attendees.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No attendees found"
              description={
                eventId || ticketTypeId || status || searchTerm
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Attendees will appear here as tickets are issued for your events.'
              }
            />
          ) : (
            <>
              <div className="space-y-3">
                {attendeesQuery.data.attendees.map((attendee) => (
                  <article
                    key={attendee._id}
                    className="glass-card rounded-2xl border border-slate-800 p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-white">
                            {attendee.attendeeName}
                          </h2>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${ticketStatusStyles[attendee.status]}`}
                          >
                            {attendee.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="flex items-center gap-1.5 text-xs text-slate-400">
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          {attendee.attendeeEmail}
                        </p>
                        <p className="text-xs text-indigo-200">
                          {attendee.event?.title ?? 'Unknown Event'}
                          {attendee.ticketCategory ? ` • ${attendee.ticketCategory.name}` : ''}
                        </p>
                      </div>

                      <div className="space-y-1 text-xs sm:text-right">
                        <p className="inline-flex items-center gap-1 font-mono font-semibold text-white sm:justify-end">
                          <Ticket className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
                          {attendee.ticketCode}
                        </p>
                        {attendee.booking && (
                          <p className="font-mono text-slate-400">
                            Booking: {attendee.booking.bookingReference}
                          </p>
                        )}
                        {attendee.checkedInAt && (
                          <p className="inline-flex items-center gap-1 text-emerald-300 sm:justify-end">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Checked in {formatDateTime(attendee.checkedInAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {attendeesQuery.data.meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-sm">
                  <p className="text-slate-400">
                    Page {attendeesQuery.data.meta.page} of {attendeesQuery.data.meta.totalPages} (
                    {attendeesQuery.data.meta.total} attendees)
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
                      disabled={page >= attendeesQuery.data.meta.totalPages}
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
