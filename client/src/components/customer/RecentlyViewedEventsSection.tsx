import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Calendar, Clock, MapPin, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { EVENT_IMAGES } from '@/config/eventImages';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface RecentlyViewedEventItem {
  _id: string;
  title: string;
  slug: string;
  bannerUrl?: string;
  startDate: string;
  venue?: {
    name?: string;
    city?: string;
    isOnline?: boolean;
  };
}

const formatDate = (iso?: string): string => {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

export const RecentlyViewedEventsSection: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetch = isAuthenticated && hasToken;

  const recentQuery = useQuery({
    queryKey: ['events', 'recently-viewed'],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<RecentlyViewedEventItem[] | { events?: RecentlyViewedEventItem[] }>
      >('/events/recently-viewed');
      const payload = data.data;
      if (Array.isArray(payload)) return payload;
      return payload?.events ?? [];
    },
  });

  if (!canFetch) {
    return null;
  }

  const events = recentQuery.data ?? [];

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[#1A1A1A]">Recently Viewed</h2>
        <Link to="/events" className="text-xs font-semibold text-[#1B3B2B] hover:underline">
          Browse All →
        </Link>
      </div>

      {recentQuery.isPending ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="editorial-card animate-pulse rounded-2xl overflow-hidden">
              <div className="aspect-[16/10] bg-[#E5DEC9]/60" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-3/4 rounded bg-[#E5DEC9]/70" />
                <div className="h-3.5 w-1/2 rounded bg-[#E5DEC9]/50" />
              </div>
            </div>
          ))}
        </div>
      ) : recentQuery.isError ? (
        <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-6 w-6 text-rose-600" />
          <p className="text-sm text-rose-700">
            {recentQuery.error instanceof Error
              ? recentQuery.error.message
              : 'Unable to load recently viewed events.'}
          </p>
          <button
            type="button"
            onClick={() => recentQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recently viewed events"
          description="Events you explore will appear here so you can easily return to them."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.slice(0, 6).map((event) => {
            const venueLabel = event.venue?.isOnline
              ? 'Online Event'
              : [event.venue?.name, event.venue?.city].filter(Boolean).join(', ') || 'Venue TBA';

            return (
              <motion.article
                key={event._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="editorial-card group overflow-hidden rounded-2xl transition-all hover:-translate-y-0.5"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#13293D]">
                  <img
                    src={event.bannerUrl || EVENT_IMAGES.fallback}
                    alt={event.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = EVENT_IMAGES.fallback;
                    }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 space-y-3">
                  <h3 className="text-lg font-bold text-[#1A1A1A] line-clamp-1">{event.title}</h3>
                  <div className="space-y-1 text-xs text-[#5E5A52]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#1B3B2B]" />
                      <span>{formatDate(event.startDate)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C26D4A]" />
                      <span className="truncate">{venueLabel}</span>
                    </div>
                  </div>
                  <Link
                    to={`/events/${event.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                  >
                    View Event <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
};
