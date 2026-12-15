import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Calendar,
  CalendarSearch,
  MapPin,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { EVENT_IMAGES } from '@/config/eventImages';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface PublicEventItem {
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

export const EventsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get('search') ?? '';
  const [inputValue, setInputValue] = useState(activeSearch);

  const eventsQuery = useQuery({
    queryKey: ['events', 'search', activeSearch],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<PublicEventItem[]>>('/events', {
        params: activeSearch.trim() ? { search: activeSearch.trim() } : undefined,
      });
      return data.data ?? [];
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) {
      setSearchParams({ search: trimmed });
    } else {
      setSearchParams({});
    }
  };

  const handleClear = () => {
    setInputValue('');
    setSearchParams({});
  };

  const events = eventsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1A1A]">Discover Events</h1>
          <p className="mt-1 text-sm text-[#5E5A52]">
            Search published events by title, venue, city, or artist.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-[#E5DEC9] bg-white p-1.5"
        >
          <Search className="ml-3 h-4 w-4 shrink-0 text-[#5E5A52]" />
          <input
            type="search"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Search events, venues, or cities..."
            aria-label="Search events"
            className="w-full bg-transparent px-2 py-2 text-sm text-[#1A1A1A] placeholder:text-[#5E5A52] outline-none"
          />
          {inputValue && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="rounded-lg p-1.5 text-[#5E5A52] hover:bg-[#FAF6EE] hover:text-[#1A1A1A]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            className="rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            Search
          </button>
        </form>
      </div>

      {eventsQuery.isPending ? (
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
      ) : eventsQuery.isError ? (
        <div className="editorial-card rounded-2xl border-rose-300 p-8 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
          <p className="text-sm text-rose-700">
            {eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'Failed to load events.'}
          </p>
          <button
            type="button"
            onClick={() => eventsQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarSearch}
          title={activeSearch ? `No events matching "${activeSearch}"` : 'No published events yet'}
          description="Try a different keyword, venue, or city."
          action={
            activeSearch ? (
              <button
                type="button"
                onClick={handleClear}
                className="rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white"
              >
                Clear Search
              </button>
            ) : undefined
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
                <Link to={`/events/${event.slug}`} className="block">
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
                  <div className="p-5 space-y-2.5">
                    <h2 className="text-lg font-bold text-[#1A1A1A] line-clamp-1">
                      {event.title}
                    </h2>
                    <p className="text-xs text-[#5E5A52] line-clamp-2">{event.summary}</p>
                    <div className="pt-2 space-y-1 text-xs text-[#5E5A52]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#1B3B2B]" />
                        <span>{formatDate(event.startDate)}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#C26D4A]" />
                        <span className="truncate">{venueLabel}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
};
