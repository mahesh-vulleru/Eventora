import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Heart,
  HeartOff,
  MapPin,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/shared/StatCard';
import { EVENT_IMAGES } from '@/config/eventImages';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface FavoriteEventItem {
  _id: string;
  eventId: {
    _id: string;
    title: string;
    slug: string;
    bannerUrl?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    startingPrice?: number;
    currency?: string;
    isSoldOut?: boolean;
    categoryId?: { name?: string } | string;
    venue?: {
      name?: string;
      city?: string;
      isOnline?: boolean;
    };
  } | null;
  createdAt: string;
}

const formatDate = (iso?: string): string => {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

export const CustomerFavoritesPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetch = isAuthenticated && hasToken;
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<
    'recent' | 'oldest' | 'upcoming' | 'price_asc' | 'price_desc'
  >('recent');
  const [nowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  };

  const favoritesQuery = useQuery({
    queryKey: ['favorites'],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<FavoriteEventItem[] | { favorites?: FavoriteEventItem[] }>
      >('/favorites');
      const payload = data.data;
      if (Array.isArray(payload)) return payload;
      return payload?.favorites ?? [];
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (eventId: string) => {
      await apiClient.delete(`/favorites/${eventId}`);
    },
    onMutate: async (eventId) => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] });
      const previous = queryClient.getQueryData<FavoriteEventItem[]>(['favorites']);
      queryClient.setQueryData<FavoriteEventItem[]>(['favorites'], (old) =>
        (old ?? []).filter((f) => f.eventId?._id !== eventId && f._id !== eventId)
      );
      return { previous };
    },
    onError: (_err, _eventId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['favorites'], context.previous);
      }
      showToast('Failed to remove favorite. Please try again.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  const allFavorites = useMemo(
    () => (Array.isArray(favoritesQuery.data) ? favoritesQuery.data : []),
    [favoritesQuery.data]
  );

  const stats = useMemo(() => {
    let upcoming = 0;
    let available = 0;
    let unavailable = 0;

    for (const fav of allFavorites) {
      const ev = fav.eventId;
      if (!ev || ev.status !== 'published' || ev.isSoldOut) {
        unavailable += 1;
        continue;
      }
      available += 1;
      const startMs = ev.startDate ? new Date(ev.startDate).getTime() : NaN;
      if (!Number.isNaN(startMs) && startMs >= nowMs) {
        upcoming += 1;
      }
    }

    return {
      total: allFavorites.length,
      upcoming,
      available,
      unavailable,
    };
  }, [allFavorites, nowMs]);

  const filteredFavorites = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = allFavorites.filter((fav) => {
      const title = fav.eventId?.title ?? '';
      const matchesSearch = !term || title.toLowerCase().includes(term);
      const catObj = fav.eventId?.categoryId;
      const catName = typeof catObj === 'object' && catObj?.name ? catObj.name : '';
      const matchesCategory =
        categoryFilter === 'all' || catName.toLowerCase() === categoryFilter.toLowerCase();
      return matchesSearch && matchesCategory;
    });

    return list.sort((a, b) => {
      if (sortBy === 'recent') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'upcoming') {
        const aTime = a.eventId?.startDate ? new Date(a.eventId.startDate).getTime() : Infinity;
        const bTime = b.eventId?.startDate ? new Date(b.eventId.startDate).getTime() : Infinity;
        return aTime - bTime;
      }
      const aPrice = a.eventId?.startingPrice ?? Infinity;
      const bPrice = b.eventId?.startingPrice ?? Infinity;
      return sortBy === 'price_asc' ? aPrice - bPrice : bPrice - aPrice;
    });
  }, [allFavorites, search, categoryFilter, sortBy]);

  const handleShare = async (slug: string, title: string) => {
    const url = `${window.location.origin}/events/${slug}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Event link copied!');
    } catch {
      showToast('Unable to copy event link.');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Remove all saved events from your favorites?')) return;
    await Promise.all(
      allFavorites
        .map((f) => f.eventId?._id)
        .filter((id): id is string => Boolean(id))
        .map((id) => removeMutation.mutateAsync(id))
    );
  };

  if (!canFetch) {
    return (
      <div className="editorial-card rounded-2xl p-8 text-center space-y-3">
        <h1 className="text-2xl font-bold text-[#1A1A1A]">Favorites</h1>
        <p className="text-sm text-[#5E5A52]">
          Sign in with your customer account to manage your saved events.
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
          <h1 className="text-2xl font-bold text-[#1A1A1A]">Saved Favorites</h1>
          <p className="mt-1 text-sm text-[#5E5A52]">
            Manage your bookmarked events and check live availability.
          </p>
        </div>

        {allFavorites.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </button>
        )}
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Saved" value={String(stats.total)} hint="Bookmarked events" icon={Heart} />
        <StatCard label="Upcoming" value={String(stats.upcoming)} hint="Scheduled ahead" icon={Calendar} />
        <StatCard label="Available" value={String(stats.available)} hint="Open for booking" icon={CheckCircle2} />
        <StatCard label="Unavailable" value={String(stats.unavailable)} hint="Sold out or ended" icon={XCircle} />
      </div>

      {/* Search, Category & Sort */}
      <div className="editorial-card rounded-2xl p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E5A52]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved events..."
            aria-label="Search favorites"
            className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] py-2 pl-10 pr-4 text-sm text-[#1A1A1A] outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A]"
          >
            <option value="all">All Categories</option>
            <option value="music">Music</option>
            <option value="tech">Tech</option>
            <option value="workshop">Workshop</option>
            <option value="cultural">Cultural</option>
            <option value="sports">Sports</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as 'recent' | 'oldest' | 'upcoming' | 'price_asc' | 'price_desc'
              )
            }
            aria-label="Sort favorites"
            className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A]"
          >
            <option value="recent">Recently Added</option>
            <option value="oldest">Oldest Added</option>
            <option value="upcoming">Upcoming Event Date</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {favoritesQuery.isPending ? (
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
      ) : favoritesQuery.isError ? (
        <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
          <p className="text-sm text-rose-700">
            {favoritesQuery.error instanceof Error
              ? favoritesQuery.error.message
              : 'Failed to load favorites.'}
          </p>
          <button
            type="button"
            onClick={() => favoritesQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : filteredFavorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No favorite events found"
          description="Save events you love to keep track of dates and ticket availability."
          action={
            <Link
              to="/events"
              className="inline-block rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Browse Events
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFavorites.map((fav) => {
            const ev = fav.eventId;
            if (!ev) return null;
            const venueLabel = ev.venue?.isOnline
              ? 'Online Event'
              : [ev.venue?.name, ev.venue?.city].filter(Boolean).join(', ') || 'Venue TBA';

            return (
              <article key={fav._id} className="editorial-card overflow-hidden rounded-2xl">
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#13293D]">
                  <img
                    src={ev.bannerUrl || EVENT_IMAGES.fallback}
                    alt={ev.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = EVENT_IMAGES.fallback;
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-bold text-[#1A1A1A] line-clamp-1">{ev.title}</h3>
                    <button
                      type="button"
                      onClick={() => removeMutation.mutate(ev._id)}
                      aria-label={`Remove ${ev.title} from favorites`}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <HeartOff className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-1 text-xs text-[#5E5A52]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#1B3B2B]" />
                      <span>{formatDate(ev.startDate)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C26D4A]" />
                      <span className="truncate">{venueLabel}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E5DEC9]">
                    <Link
                      to={`/events/${ev.slug}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#1B3B2B] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      View Details <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleShare(ev.slug, ev.title)}
                      aria-label={`Share ${ev.title}`}
                      className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] p-2 text-[#1A1A1A]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#1B3B2B] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
