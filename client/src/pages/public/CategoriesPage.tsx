import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Code2,
  Grid2x2,
  MapPin,
  Music,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { EVENT_IMAGES } from '@/config/eventImages';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CategoryItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
}

interface CategoryEventItem {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  bannerUrl?: string;
  startDate: string;
  categoryId?: { _id?: string; name?: string; slug?: string } | string;
  venue?: {
    name?: string;
    city?: string;
    isOnline?: boolean;
  };
}

const CATEGORY_META: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }>; description: string }
> = {
  music: { label: 'Music', icon: Music, description: 'Live concerts, festivals, and DJ nights.' },
  tech: { label: 'Tech', icon: Code2, description: 'Conferences, hackathons, and tech talks.' },
  workshop: { label: 'Workshop', icon: Sparkles, description: 'Hands-on learning and masterclasses.' },
  cultural: { label: 'Cultural', icon: Palette, description: 'Art, theatre, and cultural fests.' },
  sports: { label: 'Sports', icon: Trophy, description: 'Tournaments, marathons, and matches.' },
  more: { label: 'All Categories', icon: Grid2x2, description: 'Explore every event category.' },
};

const formatDate = (iso?: string): string => {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

export const CategoriesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = (searchParams.get('category') ?? '').toLowerCase();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'upcoming' | 'title'>('upcoming');

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CategoryItem[]>>('/categories');
      return data.data ?? [];
    },
  });

  const eventsQuery = useQuery({
    queryKey: ['events', 'category', activeCategory],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CategoryEventItem[]>>('/events');
      return data.data ?? [];
    },
  });

  const isOverviewMode = !activeCategory || activeCategory === 'more';
  const meta = CATEGORY_META[activeCategory] ?? {
    label: activeCategory ? activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1) : 'Categories',
    icon: Grid2x2,
    description: 'Browse published events in this category.',
  };
  const ActiveIcon = meta.icon;

  const filteredEvents = useMemo(() => {
    const list = eventsQuery.data ?? [];
    const term = search.trim().toLowerCase();

    return list
      .filter((ev) => {
        if (!isOverviewMode) {
          const catName =
            typeof ev.categoryId === 'object' && ev.categoryId?.name
              ? ev.categoryId.name.toLowerCase()
              : '';
          const catSlug =
            typeof ev.categoryId === 'object' && ev.categoryId?.slug
              ? ev.categoryId.slug.toLowerCase()
              : '';
          if (catName !== activeCategory && catSlug !== activeCategory) {
            return false;
          }
        }
        return !term || ev.title.toLowerCase().includes(term);
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
      });
  }, [eventsQuery.data, activeCategory, isOverviewMode, search, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Breadcrumb & Header */}
      <div className="space-y-3">
        <nav className="flex items-center gap-2 text-xs text-[#5E5A52]">
          <Link to="/" className="hover:underline">Home</Link>
          <span>/</span>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="hover:underline"
          >
            Categories
          </button>
          {!isOverviewMode && (
            <>
              <span>/</span>
              <span className="font-semibold text-[#1A1A1A]">{meta.label}</span>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1B3B2B] text-white">
              <ActiveIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-[#1A1A1A]">{meta.label}</h1>
              <p className="text-sm text-[#5E5A52]">
                {meta.description} ({filteredEvents.length} events)
              </p>
            </div>
          </div>

          {!isOverviewMode && (
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#1B3B2B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Categories
            </button>
          )}
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(categoriesQuery.data?.length
          ? categoriesQuery.data.map((c) => ({ slug: c.slug, label: c.name }))
          : Object.entries(CATEGORY_META)
              .filter(([k]) => k !== 'more')
              .map(([slug, v]) => ({ slug, label: v.label }))
        ).map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setSearchParams({ category: cat.slug })}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeCategory === cat.slug
                ? 'bg-[#1B3B2B] text-white'
                : 'border border-[#E5DEC9] bg-white text-[#1A1A1A] hover:bg-[#FAF6EE]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Search & Sort */}
      <div className="editorial-card rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E5A52]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search in ${meta.label}...`}
            aria-label="Search within category"
            className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] py-2 pl-10 pr-4 text-sm text-[#1A1A1A] outline-none"
          />
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'upcoming' | 'title')}
          aria-label="Sort category events"
          className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A]"
        >
          <option value="upcoming">Upcoming Date</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>

      {/* Events Grid */}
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
        <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
          <p className="text-sm text-rose-700">
            {eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'Failed to load category events.'}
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
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={Grid2x2}
          title={`No events in ${meta.label}`}
          description="Try another category or clear your search."
          action={
            <Link
              to="/events"
              className="inline-block rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Browse All Events
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event) => {
            const venueLabel = event.venue?.isOnline
              ? 'Online Event'
              : [event.venue?.name, event.venue?.city].filter(Boolean).join(', ') || 'Venue TBA';

            return (
              <article key={event._id} className="editorial-card group overflow-hidden rounded-2xl">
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
                  <div className="p-5 space-y-2">
                    <h2 className="text-lg font-bold text-[#1A1A1A] line-clamp-1">{event.title}</h2>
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
