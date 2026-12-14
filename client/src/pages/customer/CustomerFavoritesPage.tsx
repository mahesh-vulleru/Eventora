import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Heart, MapPin, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, CustomerFavorites, FavoriteStatus } from '@/types';

const formatEventDate = (date: string): string => {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return 'Date to be announced';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate);
};

export const CustomerFavoritesPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const favoritesQuery = useQuery({
    queryKey: ['customer-favorites', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CustomerFavorites>>('/favorites');
      if (!data.data) {
        throw new Error(data.message || 'Favorite events were not returned.');
      }
      return data.data;
    },
  });
  const removeFavoriteMutation = useMutation({
    mutationFn: async (slug: string) => {
      const { data } = await apiClient.delete<ApiResponse<FavoriteStatus>>(
        `/favorites/${encodeURIComponent(slug)}`
      );
      if (!data.data) {
        throw new Error(data.message || 'Favorite could not be removed.');
      }
      return data.data;
    },
    onSuccess: async (_status, slug) => {
      queryClient.setQueryData(
        ['customer-favorite-status', user?.id, slug],
        { isFavorite: false } satisfies FavoriteStatus
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customer-favorites', user?.id] }),
        queryClient.invalidateQueries({
          queryKey: ['customer-recommended-events', user?.id],
        }),
      ]);
    },
  });

  if (favoritesQuery.isPending) {
    return <p className="py-12 text-center text-slate-400">Loading your favorite events...</p>;
  }

  if (favoritesQuery.isError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-white">Favorite Events</h1>
        <p role="alert" className="text-sm text-rose-400">
          Unable to load your favorites: {favoritesQuery.error.message}
        </p>
        <button
          type="button"
          onClick={() => void favoritesQuery.refetch()}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-white hover:border-indigo-400"
        >
          Try again
        </button>
      </div>
    );
  }

  const favorites = favoritesQuery.data.favorites;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Favorite Events</h1>
        <p className="mt-1 text-sm text-slate-400">
          Events you have saved to come back to later.
        </p>
      </div>

      {favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No favorite events yet"
          description="Save events you are interested in and they will appear here."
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
        <div className="grid gap-4 md:grid-cols-2">
          {favorites.map((event) => (
            <article
              key={event.id}
              className="glass-card overflow-hidden rounded-2xl border border-slate-800"
            >
              <Link to={`/events/${encodeURIComponent(event.slug)}`} className="block">
                {event.bannerUrl ? (
                  <img
                    src={event.bannerUrl}
                    alt={`${event.title} banner`}
                    className="h-44 w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-44 items-center justify-center bg-gradient-to-br from-purple-900/40 to-indigo-900/40">
                    <Heart className="h-8 w-8 text-indigo-300" />
                  </div>
                )}
              </Link>
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/events/${encodeURIComponent(event.slug)}`}
                    className="text-lg font-semibold text-white hover:text-indigo-300"
                  >
                    {event.title}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${event.title} from favorites`}
                    disabled={removeFavoriteMutation.isPending}
                    onClick={() => removeFavoriteMutation.mutate(event.slug)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="line-clamp-2 text-sm text-slate-400">{event.summary}</p>
                <div className="space-y-2 text-xs text-slate-400">
                  <p className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 shrink-0 text-indigo-300" />
                    {formatEventDate(event.startDate)}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-indigo-300" />
                    {event.venue.isOnline
                      ? 'Online event'
                      : [event.venue.name, event.venue.city, event.venue.country]
                          .filter(Boolean)
                          .join(', ')}
                  </p>
                </div>
                {removeFavoriteMutation.isError &&
                  removeFavoriteMutation.variables === event.slug && (
                    <p role="alert" className="text-xs text-rose-400">
                      Could not remove this event: {removeFavoriteMutation.error.message}
                    </p>
                  )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
