import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CalendarSearch,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { apiClient } from '@/services/api';
import type { ApiResponse, EventCatalogItem, EventCatalogMeta } from '@/types';

const EVENTS_PER_PAGE = 12;

const formatEventDate = (date: string): string => {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return 'Date to be announced';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate);
};

export const EventsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = Number(searchParams.get('page') ?? '1');
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const searchQuery = searchParams.get('search') ?? '';
  const venueQuery = searchParams.get('venue') ?? '';

  const [searchInput, setSearchInput] = useState(searchQuery);
  const [venueInput, setVenueInput] = useState(venueQuery);

  useEffect(() => {
    setSearchInput(searchQuery);
    setVenueInput(venueQuery);
  }, [searchQuery, venueQuery]);

  const eventsQuery = useQuery({
    queryKey: ['events', 'catalog', page, searchQuery, venueQuery],
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<EventCatalogItem[], EventCatalogMeta>
      >('/events', {
        params: {
          page,
          limit: EVENTS_PER_PAGE,
          ...(searchQuery ? { search: searchQuery } : {}),
          ...(venueQuery ? { venue: venueQuery } : {}),
        },
      });
      if (!data.data) {
        throw new Error(data.message || 'The event catalog was not returned.');
      }
      if (!data.meta) {
        throw new Error('The event catalog pagination details were not returned.');
      }
      return { events: data.data, ...data.meta };
    },
  });

  const applySearch = (nextSearch: string, nextVenue: string): void => {
    const nextParams = new URLSearchParams(searchParams);
    const trimmedSearch = nextSearch.trim();
    const trimmedVenue = nextVenue.trim();

    if (trimmedSearch) {
      nextParams.set('search', trimmedSearch);
    } else {
      nextParams.delete('search');
    }

    if (trimmedVenue) {
      nextParams.set('venue', trimmedVenue);
    } else {
      nextParams.delete('venue');
    }

    nextParams.delete('page');
    setSearchParams(nextParams);
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    applySearch(searchInput, venueInput);
  };

  const handleClearSearch = (): void => {
    setSearchInput('');
    setVenueInput('');
    applySearch('', '');
  };

  const hasActiveSearch = Boolean(searchQuery || venueQuery);

  const goToPage = (nextPage: number): void => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextPage === 1) {
      nextParams.delete('page');
    } else {
      nextParams.set('page', String(nextPage));
    }
    setSearchParams(nextParams);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <header className="space-y-5">
        <div>
          <h1 className="text-3xl font-bold text-white">Discover Events</h1>
          <p className="mt-2 text-sm text-slate-400">
            Browse published events and search by event name, city, or venue.
          </p>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Search events"
          className="glass-card grid gap-3 rounded-2xl p-4 sm:grid-cols-12"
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
              placeholder="Search events by name..."
              aria-label="Search events by name"
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="relative sm:col-span-5">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={venueInput}
              onChange={(e) => setVenueInput(e.target.value)}
              placeholder="Search by city or venue..."
              aria-label="Search by city or venue"
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              Search
            </button>
            {hasActiveSearch && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search filters"
                className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-3 py-2.5 text-slate-300 hover:border-indigo-400 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      </header>

      {eventsQuery.isPending ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: EVENTS_PER_PAGE }, (_, index) => (
            <div key={index} className="glass-card animate-pulse overflow-hidden rounded-2xl">
              <div className="h-44 bg-slate-800/60" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-2/3 rounded bg-slate-800/60" />
                <div className="h-3 w-full rounded bg-slate-800/60" />
                <div className="h-3 w-1/2 rounded bg-slate-800/60" />
              </div>
            </div>
          ))}
        </div>
      ) : eventsQuery.isError ? (
        <section className="space-y-4">
          <p role="alert" className="text-sm text-rose-400">
            Unable to load events: {eventsQuery.error.message}
          </p>
          <button
            type="button"
            onClick={() => void eventsQuery.refetch()}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-white hover:border-indigo-400"
          >
            Try again
          </button>
        </section>
      ) : eventsQuery.data.events.length === 0 ? (
        <EmptyState
          icon={CalendarSearch}
          title={hasActiveSearch ? 'No matching events found' : 'No events on this page'}
          description={
            hasActiveSearch
              ? 'Try adjusting your event name, city, or venue search terms.'
              : 'There are no published events to display here right now.'
          }
          action={
            hasActiveSearch ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                Clear search
              </button>
            ) : eventsQuery.data.totalPages > 0 && page > eventsQuery.data.totalPages ? (
              <button
                type="button"
                onClick={() => goToPage(eventsQuery.data.totalPages)}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                Go to the last page
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {eventsQuery.data.events.map((event) => (
              <article
                key={event._id}
                className="glass-card overflow-hidden rounded-2xl transition hover:border-indigo-400/40"
              >
                <Link
                  to={`/events/${encodeURIComponent(event.slug)}`}
                  aria-label={`View ${event.title}`}
                  className="block"
                >
                  {event.bannerUrl ? (
                    <img
                      src={event.bannerUrl}
                      alt={`${event.title} banner`}
                      className="h-48 w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-48 items-center justify-center bg-gradient-to-br from-purple-900/40 to-indigo-900/40">
                      <CalendarDays className="h-9 w-9 text-indigo-300" />
                    </div>
                  )}
                  <div className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="line-clamp-1 text-lg font-semibold text-white">
                        {event.title}
                      </h2>
                      {event.isFeatured && (
                        <span className="shrink-0 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-medium text-amber-300">
                          Featured
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 min-h-10 text-sm text-slate-400">
                      {event.summary}
                    </p>
                    {event.categoryId && (
                      <span className="inline-flex rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-300">
                        {event.categoryId.name}
                      </span>
                    )}
                    <p className="flex items-center gap-2 text-sm text-slate-300">
                      <CalendarDays className="h-4 w-4 shrink-0 text-indigo-300" />
                      {formatEventDate(event.startDate)}
                    </p>
                    {event.venue && (
                      <p className="flex items-center gap-2 text-sm text-slate-300">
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
              </article>
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-sm text-slate-400">
              Showing {(page - 1) * eventsQuery.data.limit + 1}–
              {Math.min(page * eventsQuery.data.limit, eventsQuery.data.total)} of{' '}
              {eventsQuery.data.total} events
            </p>
            {eventsQuery.data.totalPages > 1 && (
              <nav aria-label="Event catalog pagination" className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-sm text-white hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </button>
                <span className="text-sm text-slate-300">
                  Page {page} of {eventsQuery.data.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= eventsQuery.data.totalPages}
                  onClick={() => goToPage(page + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-sm text-white hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
        </>
      )}
    </div>
  );
};
