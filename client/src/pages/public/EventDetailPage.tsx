import React from 'react';
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  ExternalLink,
  MapPin,
  Ticket,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface EventDetails {
  title: string;
  description: string;
  bannerUrl?: string;
  galleryUrls: string[];
  startDate: string;
  endDate: string;
  venue: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
  };
  organizer: {
    organizationName: string;
    description?: string;
    logoUrl?: string;
    website?: string;
    isVerified: boolean;
  } | null;
}

const eventDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const EventDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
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
          description={eventQuery.error.message}
        />
      </div>
    );
  }

  const venue = eventQuery.data.venue;
  const mapLocation = [venue.name, venue.address, venue.city, venue.country]
    .filter(Boolean)
    .join(', ');

  return (
    <article className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      {eventQuery.data.bannerUrl && (
        <img
          src={eventQuery.data.bannerUrl}
          alt={`${eventQuery.data.title} event banner`}
          className="aspect-[21/9] w-full rounded-2xl border border-slate-800 object-cover"
        />
      )}

      <header className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-300">
          Event details
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{eventQuery.data.title}</h1>
      </header>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-indigo-300" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-white">Date and time</h2>
        </div>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-400">Starts</dt>
            <dd className="mt-1 font-medium text-white">
              {eventDateTimeFormatter.format(new Date(eventQuery.data.startDate))}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-400">Ends</dt>
            <dd className="mt-1 font-medium text-white">
              {eventDateTimeFormatter.format(new Date(eventQuery.data.endDate))}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-slate-500">Times are shown in your local timezone.</p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex items-center gap-3">
          <MapPin className="h-5 w-5 text-indigo-300" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-white">Venue</h2>
        </div>
        <h3 className="mt-4 font-medium text-white">{venue.name}</h3>
        <p className="mt-1 text-sm text-slate-300">
          {venue.isOnline
            ? 'Online event'
            : [
                venue.address,
                venue.city,
                venue.country,
              ]
                .filter(Boolean)
                .join(', ') || 'Venue address has not been provided.'}
        </p>
      </section>

      {!venue.isOnline && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">Interactive map</h2>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapLocation)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-sm font-medium text-indigo-300 hover:text-indigo-200"
            >
              Open in Google Maps
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          {mapLocation ? (
            <iframe
              title={`Map showing ${venue.name}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapLocation)}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="mt-4 h-72 w-full rounded-xl border border-slate-800"
            />
          ) : (
            <p className="mt-4 text-sm text-slate-400">
              A map is unavailable because this venue has no location details.
            </p>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Organized by
        </h2>
        {eventQuery.data.organizer ? (
          <div className="mt-4 flex items-start gap-4">
            {eventQuery.data.organizer.logoUrl ? (
              <img
                src={eventQuery.data.organizer.logoUrl}
                alt={`${eventQuery.data.organizer.organizationName} logo`}
                className="h-14 w-14 rounded-xl border border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-white">
                  {eventQuery.data.organizer.organizationName}
                </h3>
                {eventQuery.data.organizer.isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                    <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                    Verified
                  </span>
                )}
              </div>
              {eventQuery.data.organizer.description && (
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-300">
                  {eventQuery.data.organizer.description}
                </p>
              )}
              {eventQuery.data.organizer.website && (
                <p className="mt-2 break-all text-sm text-indigo-300">
                  {eventQuery.data.organizer.website}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-400">
            Organizer information is currently unavailable.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
        <h2 className="text-xl font-semibold text-white">About this event</h2>
        <p className="mt-4 whitespace-pre-line leading-7 text-slate-300">
          {eventQuery.data.description}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
        <h2 className="text-xl font-semibold text-white">Photo gallery</h2>
        {eventQuery.data.galleryUrls.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {eventQuery.data.galleryUrls.map((imageUrl, index) => (
              <img
                key={`${imageUrl}-${index}`}
                src={imageUrl}
                alt={`${eventQuery.data.title} gallery image ${index + 1}`}
                loading="lazy"
                className="aspect-[4/3] w-full rounded-xl border border-slate-800 object-cover"
              />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-400">No gallery images have been added yet.</p>
        )}
      </section>
    </article>
  );
};
