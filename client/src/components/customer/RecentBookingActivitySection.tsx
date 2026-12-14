import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, CalendarDays, Clock3, ExternalLink, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, BookingStatus, RecentBookingActivities } from '@/types';

const bookingStatusLabel: Record<BookingStatus, string> = {
  pending: 'Payment pending',
  confirmed: 'Booking confirmed',
  cancelled: 'Booking cancelled',
  refunded: 'Refund completed',
};

const bookingStatusStyle: Record<BookingStatus, string> = {
  pending: 'bg-amber-500/15 text-amber-300',
  confirmed: 'bg-emerald-500/15 text-emerald-300',
  cancelled: 'bg-rose-500/15 text-rose-300',
  refunded: 'bg-slate-500/15 text-slate-300',
};

const formatDate = (date: string): string => {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate);
};

const formatAmount = (amount: number, currency: string): string =>
  `${currency} ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const RecentBookingActivitySection: React.FC = () => {
  const { user } = useAuth();
  const activityQuery = useQuery({
    queryKey: ['customer-booking-activity', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<RecentBookingActivities>>(
        '/bookings/my/activity'
      );
      if (!data.data) {
        throw new Error(data.message || 'Recent booking activity was not returned.');
      }
      return data.data;
    },
  });

  if (activityQuery.isPending) {
    return (
      <section className="glass-card rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Recent Booking Activity</h2>
        <p className="mt-3 text-sm text-slate-400">Loading your latest booking updates...</p>
      </section>
    );
  }

  if (activityQuery.isError) {
    return (
      <section className="glass-card space-y-3 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Recent Booking Activity</h2>
        <p role="alert" className="text-sm text-rose-400">
          Unable to load booking activity: {activityQuery.error.message}
        </p>
        <button
          type="button"
          onClick={() => void activityQuery.refetch()}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-white hover:border-indigo-400"
        >
          Try again
        </button>
      </section>
    );
  }

  const activities = activityQuery.data.activities;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Recent Booking Activity</h2>
        <p className="mt-1 text-sm text-slate-400">
          Your five most recently created or updated bookings.
        </p>
      </div>

      {activities.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No booking activity yet"
          description="Your bookings and their latest updates will appear here."
        />
      ) : (
        <div className="glass-card divide-y divide-slate-800 rounded-2xl">
          {activities.map((activity) => (
            <article
              key={activity.bookingId}
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                  <Ticket className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-white">
                      {activity.event?.title ?? 'Event details unavailable'}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        bookingStatusStyle[activity.status]
                      }`}
                    >
                      {bookingStatusLabel[activity.status]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Booking reference: {activity.bookingReference}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      {activity.ticketCount} {activity.ticketCount === 1 ? 'ticket' : 'tickets'}
                    </span>
                    <span>{formatAmount(activity.totalAmount, activity.currency)}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDate(activity.activityAt)}
                    </span>
                    {activity.event && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        Event: {formatDate(activity.event.startDate)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {activity.event && (
                <Link
                  to={`/events/${encodeURIComponent(activity.event.slug)}`}
                  aria-label={`View ${activity.event.title}`}
                  className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-indigo-300 hover:text-indigo-200"
                >
                  View event
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
