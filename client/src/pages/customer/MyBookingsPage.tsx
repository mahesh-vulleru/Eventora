import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Ticket,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatCard } from '@/components/shared/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { BookingCard, type CustomerBookingItem } from '@/features/bookings/components/BookingCard';
import { BookingEmptyState } from '@/features/bookings/components/BookingEmptyState';
import { BookingFilters } from '@/features/bookings/components/BookingFilters';
import { BookingListSkeleton } from '@/features/bookings/components/BookingListSkeleton';
import { BookingSearch } from '@/features/bookings/components/BookingSearch';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

const PAGE_SIZE = 6;

const escapeCsv = (value: string | number): string => {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const MyBookingsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetch = isAuthenticated && hasToken;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [nowMs] = useState(() => Date.now());

  const bookingsQuery = useQuery({
    queryKey: ['bookings', 'my'],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<CustomerBookingItem[] | { bookings?: CustomerBookingItem[] }>
      >('/bookings/my');
      const payload = data.data;
      if (Array.isArray(payload)) return payload;
      return payload?.bookings ?? [];
    },
  });

  const allBookings = useMemo(() => bookingsQuery.data ?? [], [bookingsQuery.data]);
  const isInvalidDateRange = Boolean(startDate && endDate && startDate > endDate);

  const stats = useMemo(() => {
    let upcoming = 0;
    let completed = 0;
    let cancelled = 0;

    for (const b of allBookings) {
      const st = b.status.toLowerCase();
      if (st === 'cancelled') {
        cancelled += 1;
      } else if (st === 'confirmed') {
        const eventTime = b.eventId?.startDate ? new Date(b.eventId.startDate).getTime() : NaN;
        if (!Number.isNaN(eventTime) && eventTime < nowMs) {
          completed += 1;
        } else {
          upcoming += 1;
        }
      }
    }

    return {
      total: allBookings.length,
      upcoming,
      completed,
      cancelled,
    };
  }, [allBookings, nowMs]);

  const filteredBookings = useMemo(() => {
    const term = search.trim().toLowerCase();
    const startMs = startDate ? new Date(startDate).setHours(0, 0, 0, 0) : null;
    const endMs = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : null;

    const filtered = allBookings.filter((booking) => {
      const matchesStatus =
        statusFilter === 'all' || booking.status.toLowerCase() === statusFilter;
      const matchesSearch =
        !term ||
        booking.bookingReference.toLowerCase().includes(term) ||
        (booking.eventId?.title ?? '').toLowerCase().includes(term);

      const bookingMs = new Date(booking.createdAt).getTime();
      const matchesStart = startMs === null || (!Number.isNaN(bookingMs) && bookingMs >= startMs);
      const matchesEnd = endMs === null || (!Number.isNaN(bookingMs) && bookingMs <= endMs);

      return matchesStatus && matchesSearch && matchesStart && matchesEnd;
    });

    return filtered.sort((a, b) => {
      const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [allBookings, search, statusFilter, sortOrder, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBookings = filteredBookings.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all' || startDate || endDate);

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
    setSortOrder('newest');
    setCurrentPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      'Booking Reference',
      'Event Name',
      'Booking Date',
      'Event Date',
      'Quantity',
      'Total Amount',
      'Status',
    ];
    const rows = filteredBookings.map((b) => {
      const qty = b.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
      return [
        escapeCsv(b.bookingReference),
        escapeCsv(b.eventId?.title ?? 'Event'),
        escapeCsv(b.createdAt),
        escapeCsv(b.eventId?.startDate ?? ''),
        escapeCsv(qty),
        escapeCsv(`${b.currency ?? 'INR'} ${b.totalAmount}`),
        escapeCsv(b.status),
      ].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'eventora-my-bookings.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!canFetch) {
    return (
      <div className="editorial-card rounded-2xl p-8 text-center space-y-3">
        <h1 className="text-2xl font-bold text-[#1A1A1A]">My Bookings</h1>
        <p className="text-sm text-[#5E5A52]">
          Sign in with your customer account to view your event bookings.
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">My Bookings</h1>
          <p className="mt-1 text-sm text-[#5E5A52]">
            View and track all your event reservations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredBookings.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#1B3B2B] disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Bookings" value={String(stats.total)} hint="All reservations" icon={Ticket} />
        <StatCard label="Upcoming" value={String(stats.upcoming)} hint="Confirmed upcoming" icon={CalendarCheck} />
        <StatCard label="Completed" value={String(stats.completed)} hint="Past attended events" icon={CheckCircle2} />
        <StatCard label="Cancelled" value={String(stats.cancelled)} hint="Cancelled bookings" icon={XCircle} />
      </div>

      {/* Search & Filters */}
      <div className="editorial-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <BookingSearch
            value={search}
            onChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
          />
          <BookingFilters
            status={statusFilter}
            onStatusChange={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
            }}
            sortOrder={sortOrder}
            onSortChange={(val) => {
              setSortOrder(val);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="text-xs font-medium text-[#5E5A52]">
            Booking From:
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
              className="ml-2 rounded-lg border border-[#E5DEC9] bg-[#FAF6EE] px-2.5 py-1.5 text-xs text-[#1A1A1A]"
            />
          </label>
          <label className="text-xs font-medium text-[#5E5A52]">
            To:
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
              className="ml-2 rounded-lg border border-[#E5DEC9] bg-[#FAF6EE] px-2.5 py-1.5 text-xs text-[#1A1A1A]"
            />
          </label>

          {hasFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-1.5 text-xs font-semibold text-[#1A1A1A] hover:border-[#1B3B2B]"
            >
              <RotateCcw className="h-3 w-3" />
              Clear Filters
            </button>
          )}
        </div>

        {isInvalidDateRange && (
          <p className="text-xs font-medium text-rose-600">
            Start date cannot be after end date.
          </p>
        )}
      </div>

      {bookingsQuery.isPending ? (
        <BookingListSkeleton />
      ) : bookingsQuery.isError ? (
        <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
          <p className="text-sm text-rose-700">
            {bookingsQuery.error instanceof Error
              ? bookingsQuery.error.message
              : 'Failed to load bookings.'}
          </p>
          <button
            type="button"
            onClick={() => bookingsQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : paginatedBookings.length === 0 ? (
        <BookingEmptyState hasFilters={hasFilters} onResetFilters={handleResetFilters} />
      ) : (
        <div className="space-y-4">
          {paginatedBookings.map((booking) => (
            <BookingCard key={booking._id} booking={booking} />
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-[#5E5A52]">
                Page {safePage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1A1A] disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1A1A] disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
