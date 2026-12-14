import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { BookingCard, type CustomerBookingItem } from '@/features/bookings/components/BookingCard';
import { BookingEmptyState } from '@/features/bookings/components/BookingEmptyState';
import { BookingFilters } from '@/features/bookings/components/BookingFilters';
import { BookingListSkeleton } from '@/features/bookings/components/BookingListSkeleton';
import { BookingSearch } from '@/features/bookings/components/BookingSearch';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

const PAGE_SIZE = 6;

export const MyBookingsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetch = isAuthenticated && hasToken;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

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

  const filteredBookings = useMemo(() => {
    const list = bookingsQuery.data ?? [];
    const term = search.trim().toLowerCase();

    const filtered = list.filter((booking) => {
      const matchesStatus =
        statusFilter === 'all' || booking.status.toLowerCase() === statusFilter;
      const matchesSearch =
        !term ||
        booking.bookingReference.toLowerCase().includes(term) ||
        (booking.eventId?.title ?? '').toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });

    return filtered.sort((a, b) => {
      const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [bookingsQuery.data, search, statusFilter, sortOrder]);

  const visibleBookings = filteredBookings.slice(0, visibleCount);
  const hasMore = visibleCount < filteredBookings.length;
  const hasFilters = Boolean(search.trim()) || statusFilter !== 'all';

  if (!canFetch) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center space-y-3">
        <h1 className="text-2xl font-bold text-white">My Bookings</h1>
        <p className="text-sm text-slate-400">
          Sign in with your customer account to view your event bookings.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-400">
          View and track all your event reservations.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <BookingSearch value={search} onChange={setSearch} />
        <BookingFilters
          status={statusFilter}
          onStatusChange={setStatusFilter}
          sortOrder={sortOrder}
          onSortChange={setSortOrder}
        />
      </div>

      {bookingsQuery.isPending ? (
        <BookingListSkeleton />
      ) : bookingsQuery.isError ? (
        <div className="glass-card rounded-2xl border border-rose-500/30 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-400" />
          <p className="text-sm text-rose-300">
            {bookingsQuery.error instanceof Error
              ? bookingsQuery.error.message
              : 'Failed to load bookings.'}
          </p>
          <button
            type="button"
            onClick={() => bookingsQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : visibleBookings.length === 0 ? (
        <BookingEmptyState
          hasFilters={hasFilters}
          onResetFilters={() => {
            setSearch('');
            setStatusFilter('all');
          }}
        />
      ) : (
        <div className="space-y-4">
          {visibleBookings.map((booking) => (
            <BookingCard key={booking._id} booking={booking} />
          ))}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-5 py-2.5 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/20"
              >
                Load More ({filteredBookings.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
