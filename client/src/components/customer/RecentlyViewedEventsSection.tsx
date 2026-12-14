import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, RecentlyViewedEvents } from '@/types';

const formatDate = (date: string): string => {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return 'Date to be announced';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate);
};

export const RecentlyViewedEventsSection: React.FC = () => {
  const { user } = useAuth();
  const recentlyViewedQuery = useQuery({
    queryKey: ['customer-recently-viewed', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiResponse<RecentlyViewedEvents>>('/users/me/recently-viewed');
      if (!data.data) {
        throw new Error(data.message || 'Recently viewed events were not returned.');
      }
      return data.data;
    },
  });

  if (recentlyViewedQuery.isPending) {
    return (
      <section className="glass-card rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Recently Viewed</h2>
        <p className="mt-3 text-sm text-slate-400">Loading your recently viewed events...</p>
      </section>
    );
  }

  if (recentlyViewedQuery.isError) {
    return (
      <section className="glass-card space-y-3 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Recently Viewed</h2>
        <p role="alert" className="text-sm text-rose-400">
          Unable to load recently viewed events: {recentlyViewedQuery.error.message}
        </p>
        <button
          type="button"
          onClick={() => void recentlyViewedQuery.refetch()}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-white hover:border-indigo-400"
        >
          Try again
        </button>
      </section>
    );
  }

  const events = recentlyViewedQuery.data.events;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Recently Viewed</h2>
        <p className="mt-1 text-sm text-slate-400">Pick up where you left off.</p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No recently viewed events"
          description="Events you open will appear here for quick access."
          action={
            <Link
              to="/events"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              Browse events
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {events.map((event) => (
            <Link
              key={event.id}
              to={`/events/${encodeURIComponent(event.slug)}`}
              className="glass-card overflow-hidden rounded-2xl transition hover:border-indigo-400/40"
            >
              {event.bannerUrl ? (
                <img
                  src={event.bannerUrl}
                  alt={`${event.title} banner`}
                  className="h-36 w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-36 items-center justify-center bg-gradient-to-br from-purple-900/40 to-indigo-900/40">
                  <CalendarClock className="h-8 w-8 text-indigo-300" />
                </div>
              )}
              <div className="space-y-2 p-4">
                <h3 className="line-clamp-1 font-semibold text-white">{event.title}</h3>
                <p className="line-clamp-2 min-h-10 text-sm text-slate-400">{event.summary}</p>
                <p className="flex items-center gap-2 text-xs text-slate-400">
                  <CalendarDays className="h-4 w-4 shrink-0 text-indigo-300" />
                  {formatDate(event.startDate)}
                </p>
                {event.venue && (
                  <p className="flex items-center gap-2 text-xs text-slate-400">
                    <MapPin className="h-4 w-4 shrink-0 text-indigo-300" />
                    {event.venue.isOnline
                      ? 'Online event'
                      : [event.venue.name, event.venue.city, event.venue.country]
                          .filter(Boolean)
                          .join(', ')}
                  </p>
                )}
                <p className="text-xs text-slate-500">Viewed {formatDate(event.viewedAt)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};
