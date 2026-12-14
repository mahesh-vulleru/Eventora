import React, { useEffect } from 'react';
import {
  BadgeCheck,
  Calendar,
  ExternalLink,
  Globe,
  Heart,
  Image as ImageIcon,
  MapPin,
  Ticket,
  Wifi,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, FavoriteStatus } from '@/types';

interface EventDetails {
  title: string;
  description: string;
  bannerUrl?: string | null;
  galleryUrls?: string[];
  startDate?: string;
  endDate?: string;
  venue?: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
  } | null;
  organizer?: {
    organizationName: string;
    description?: string;
    logoUrl?: string | null;
    website?: string | null;
    verificationStatus: 'pending' | 'verified' | 'rejected';
  } | null;
  ticketCategories: Array<{
    id: string;
    name: string;
    description?: string;
    price: number;
    currency: string;
  }>;
}

const formatEventDateTime = (iso?: string): string => {
  if (!iso) return 'TBA';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

export const EventDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const favoriteStatusQuery = useQuery({
    queryKey: ['customer-favorite-status', user?.id, slug],
    enabled: user?.role === 'customer' && Boolean(slug),
    queryFn: async () => {
      if (!slug) throw new Error('An event slug is required.');
      const { data } = await apiClient.get<ApiResponse<FavoriteStatus>>(
        `/favorites/${encodeURIComponent(slug)}`
      );
      if (!data.data) {
        throw new Error(data.message || 'Favorite status was not returned.');
      }
      return data.data;
    },
  });
  const favoriteMutation = useMutation({
    mutationFn: async (shouldFavorite: boolean) => {
      if (!slug) throw new Error('An event slug is required.');
      const response = shouldFavorite
        ? await apiClient.post<ApiResponse<FavoriteStatus>>(
            `/favorites/${encodeURIComponent(slug)}`
          )
        : await apiClient.delete<ApiResponse<FavoriteStatus>>(
            `/favorites/${encodeURIComponent(slug)}`
          );
      if (!response.data.data) {
        throw new Error(response.data.message || 'Favorite status was not returned.');
      }
      return response.data.data;
    },
    onSuccess: async (status) => {
      queryClient.setQueryData(['customer-favorite-status', user?.id, slug], status);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customer-favorites', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['customer-recommended-events', user?.id] }),
      ]);
    },
  });

  const eventQuery = useQuery({
    queryKey: ['events', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      if (!slug) {
        throw new Error('An event slug is required.');
      }

      const { data } = await apiClient.get<ApiResponse<EventDetails>>(
        `/events/${encodeURIComponent(slug)}`
      );
      if (!data.data) {
        throw new Error(data.message || 'Event details were not returned.');
      }
      return data.data;
    },
  });
  const recentlyViewedMutation = useMutation({
    mutationFn: async (eventSlug: string) => {
      const { data } = await apiClient.post<ApiResponse<{ recorded: boolean }>>(
        `/users/me/recently-viewed/${encodeURIComponent(eventSlug)}`
      );
      if (!data.data?.recorded) {
        throw new Error(data.message || 'Recently viewed event was not recorded.');
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['customer-recently-viewed', user?.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['customer-recommended-events', user?.id],
        }),
      ]);
    },
  });

  useEffect(() => {
    if (user?.role === 'customer' && slug && eventQuery.isSuccess) {
      recentlyViewedMutation.mutate(slug);
    }
  }, [
    eventQuery.data,
    eventQuery.isSuccess,
    recentlyViewedMutation.mutate,
    slug,
    user?.id,
    user?.role,
  ]);

  if (!slug) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState icon={Ticket} title="Event not found" description="No event was selected." />
      </div>
    );
  }

  if (eventQuery.isPending) {
    return (
      <p className="mx-auto max-w-5xl px-4 py-12 text-slate-400 sm:px-6 lg:px-8">
        Loading event details...
      </p>
    );
  }

  if (eventQuery.isError) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          icon={Ticket}
          title="Unable to load event"
          description={
            eventQuery.error instanceof Error
              ? eventQuery.error.message
              : 'Something went wrong while fetching event details.'
          }
        />
      </div>
    );
  }

  const event = eventQuery.data;
  const venueQuery = event.venue
    ? [event.venue.name, event.venue.address, event.venue.city, event.venue.country]
        .filter(Boolean)
        .join(', ')
    : '';
  const mapsSearchUrl = venueQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueQuery)}`
    : null;
  const osmEmbedUrl = venueQuery
    ? `https://www.openstreetmap.org/export/embed.html?bbox=-180,-85,180,85&layer=mapnik`
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* 1. Event Banner */}
      <div className="glass-card overflow-hidden rounded-2xl">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={`${event.title} banner`}
            className="h-64 w-full object-cover sm:h-80 lg:h-96"
          />
        ) : (
          <div className="flex h-56 w-full flex-col items-center justify-center bg-gradient-to-br from-purple-900/40 via-indigo-900/40 to-slate-900 text-slate-400 sm:h-72">
            <ImageIcon className="h-10 w-10 text-indigo-400/70" />
            <span className="mt-2 text-xs uppercase tracking-widest text-indigo-300/70">
              Eventora Featured Event
            </span>
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {/* 2. Event Title & Description */}
          <section className="glass-card rounded-2xl p-6 sm:p-8">
            {recentlyViewedMutation.isError && (
              <p role="alert" className="mb-4 text-sm text-rose-400">
                Could not update your recently viewed events: {recentlyViewedMutation.error.message}
              </p>
            )}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {event.title}
              </h1>
              {user?.role === 'customer' ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={
                      favoriteStatusQuery.isPending ||
                      favoriteStatusQuery.isError ||
                      favoriteMutation.isPending
                    }
                    onClick={() =>
                      favoriteMutation.mutate(!favoriteStatusQuery.data?.isFavorite)
                    }
                    aria-pressed={favoriteStatusQuery.data?.isFavorite ?? false}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Heart
                      className="h-4 w-4 text-pink-400"
                      fill={favoriteStatusQuery.data?.isFavorite ? 'currentColor' : 'none'}
                    />
                    {favoriteMutation.isPending
                      ? 'Saving...'
                      : favoriteStatusQuery.isPending
                        ? 'Checking...'
                        : favoriteStatusQuery.data?.isFavorite
                          ? 'Saved'
                          : 'Save event'}
                  </button>
                  {(favoriteStatusQuery.isError || favoriteMutation.isError) && (
                    <p role="alert" className="max-w-56 text-xs text-rose-400">
                      {favoriteStatusQuery.isError
                        ? favoriteStatusQuery.error.message
                        : favoriteMutation.error.message}
                    </p>
                  )}
                </div>
              ) : user ? null : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:border-indigo-400"
                >
                  <Heart className="h-4 w-4 text-pink-400" />
                  Sign in to save
                </Link>
              )}
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-300 sm:text-base">
              {event.description}
            </p>
          </section>

          {/* 3. Event Date and Time */}
          {(event.startDate || event.endDate) && (
            <section className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
                <Calendar className="h-4 w-4" />
                <h2>Date & Time</h2>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-400">Starts</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {formatEventDateTime(event.startDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-400">Ends</p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {formatEventDateTime(event.endDate)}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* 4. Venue Details & 5. Interactive Map */}
          {event.venue && (
            <section className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
                  <MapPin className="h-4 w-4" />
                  <h2>Venue Location</h2>
                </div>
                {event.venue.isOnline && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-medium text-cyan-300">
                    <Wifi className="h-3.5 w-3.5" />
                    Online Event
                  </span>
                )}
              </div>

              <div>
                <p className="text-base font-semibold text-white">{event.venue.name}</p>
                {venueQuery && (
                  <p className="mt-1 text-sm text-slate-400">
                    {[event.venue.address, event.venue.city, event.venue.country]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
              </div>

              {!event.venue.isOnline && osmEmbedUrl && (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-xl border border-slate-800">
                    <iframe
                      title={`Map for ${event.venue.name}`}
                      src={osmEmbedUrl}
                      className="h-56 w-full border-0"
                      loading="lazy"
                    />
                  </div>
                  {mapsSearchUrl && (
                    <a
                      href={mapsSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                    >
                      <span>Open in Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 7. Photo Gallery */}
          {event.galleryUrls && event.galleryUrls.length > 0 && (
            <section className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
                <ImageIcon className="h-4 w-4" />
                <h2>Event Gallery</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                {event.galleryUrls.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60"
                  >
                    <img
                      src={url}
                      alt={`${event.title} gallery ${idx + 1}`}
                      className="h-40 w-full object-cover transition-transform duration-300 hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar: 6. Organizer Information & 8. Ticket Categories */}
        <div className="space-y-6">
          {event.organizer && (
            <section className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                {event.organizer.logoUrl ? (
                  <img
                    src={event.organizer.logoUrl}
                    alt={event.organizer.organizationName}
                    className="h-12 w-12 rounded-xl object-cover border border-slate-700"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500 text-lg font-bold text-white">
                    {event.organizer.organizationName.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-base font-bold text-white">
                      {event.organizer.organizationName}
                    </h2>
                    {event.organizer.verificationStatus === 'verified' && (
                      <BadgeCheck
                        className="h-4 w-4 text-cyan-400"
                        aria-label="Verified Organizer"
                      />
                    )}
                  </div>
                  <p className="text-xs capitalize text-slate-400">
                    {event.organizer.verificationStatus} organizer
                  </p>
                </div>
              </div>

              {event.organizer.description && (
                <p className="text-sm text-slate-300">{event.organizer.description}</p>
              )}

              {event.organizer.website && (
                <a
                  href={event.organizer.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Visit Organizer Website</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </section>
          )}

          {/* 8. Ticket Categories */}
          <section className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
              <Ticket className="h-4 w-4" />
              <h2>Tickets</h2>
            </div>

            {event.ticketCategories.length === 0 ? (
              <p className="text-sm text-slate-400">
                No active ticket categories are available for this event yet.
              </p>
            ) : (
              <div className="space-y-3">
                {event.ticketCategories.map((category) => (
                  <div
                    key={category.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white">{category.name}</p>
                      <span className="text-sm font-bold text-indigo-300">
                        {category.currency} {category.price}
                      </span>
                    </div>
                    {category.description && (
                      <p className="mt-1 text-xs text-slate-400">{category.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
