import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, RecommendedEvents } from '@/types';

const formatDate = (date: string): string => {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return 'Date to be announced';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate);
};

export const RecommendedEventsSection: React.FC = () => {
  const { user } = useAuth();
  const recommendationsQuery = useQuery({
    queryKey: ['customer-recommended-events', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } =
        await apiClient.get<ApiResponse<RecommendedEvents>>('/recommendations/events');
      if (!data.data) {
        throw new Error(data.message || 'Recommended events were not returned.');
      }
      return data.data;
    },
  });

  if (recommendationsQuery.isPending) {
    return (
      <section className="glass-card rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Recommended for You</h2>
        <p className="mt-3 text-sm text-slate-400">Finding events you might enjoy...</p>
      </section>
    );
  }

  if (recommendationsQuery.isError) {
    return (
      <section className="glass-card space-y-3 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white">Recommended for You</h2>
        <p role="alert" className="text-sm text-rose-400">
          Unable to load recommendations: {recommendationsQuery.error.message}
        </p>
        <button
          type="button"
          onClick={() => void recommendationsQuery.refetch()}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-white hover:border-indigo-400"
        >
          Try again
        </button>
      </section>
    );
  }

  const events = recommendationsQuery.data.events;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Recommended for You</h2>
        <p className="mt-1 text-sm text-slate-400">
          Based on events you have saved or viewed, plus featured upcoming events.
        </p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No recommendations yet"
          description="There are no upcoming events to recommend right now. Check back soon."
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
                  <Sparkles className="h-8 w-8 text-indigo-300" />
                </div>
              )}
              <div className="space-y-2 p-4">
                <span className="inline-flex rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300">
                  {event.recommendationReason}
                </span>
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
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};
