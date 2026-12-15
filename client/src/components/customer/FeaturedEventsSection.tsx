import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Calendar, MapPin, RefreshCw, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { EVENT_IMAGES } from '@/config/eventImages';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface FeaturedEventItem {
  _id: string;
  title: string;
  slug: string;
  summary: string;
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

export const FeaturedEventsSection: React.FC = () => {
  const featuredQuery = useQuery({
    queryKey: ['events', 'featured'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<FeaturedEventItem[]>>('/events', {
        params: { featured: 'true' },
      });
      return data.data ?? [];
    },
  });

  const events = featuredQuery.data ?? [];

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[#1A1A1A]">Featured Events</h2>
        <Link to="/events" className="text-xs font-semibold text-[#1B3B2B] hover:underline">
          View All →
        </Link>
      </div>

      {featuredQuery.isPending ? (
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
      ) : featuredQuery.isError ? (
        <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-6 w-6 text-rose-600" />
          <p className="text-sm text-rose-700">
            {featuredQuery.error instanceof Error
              ? featuredQuery.error.message
              : 'Unable to load featured events.'}
          </p>
          <button
            type="button"
            onClick={() => featuredQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No featured events right now"
          description="Check back soon for curated featured experiences."
          action={
            <Link
              to="/events"
              className="inline-block rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white"
            >
              Browse All Events
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => {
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
                  <span className="inline-block rounded-full bg-[#C26D4A]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C26D4A]">
                    Featured
                  </span>
                  <h3 className="text-lg font-bold text-[#1A1A1A] line-clamp-1">{event.title}</h3>
                  <p className="text-xs text-[#5E5A52] line-clamp-2">{event.summary}</p>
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
