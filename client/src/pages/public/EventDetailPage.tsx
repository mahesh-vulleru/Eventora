import React from 'react';
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  ExternalLink,
  MapPin,
  Ticket,
  Calendar,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  MapPin,
  Ticket,
  Wifi,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface TicketCategory {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  availableQuantity: number;
  availability: 'available' | 'upcoming' | 'ended' | 'sold_out';
  salesStartAt?: string;
}

interface EventDetails {
  title: string;
  description: string;
  bannerUrl?: string;
  galleryUrls: string[];
  startDate: string;
  endDate: string;
  venue: {
  ticketCategories: TicketCategory[];
}

const ticketAvailabilityClasses: Record<TicketCategory['availability'], string> = {
  available: 'bg-emerald-500/10 text-emerald-300',
  upcoming: 'bg-indigo-500/10 text-indigo-300',
  ended: 'bg-slate-800 text-slate-400',
  sold_out: 'bg-slate-800 text-slate-400',
};

const getTicketAvailabilityLabel = (category: TicketCategory): string => {
  if (category.availability === 'available') {
    const ticketLabel = category.availableQuantity === 1 ? 'ticket' : 'tickets';
    return `${category.availableQuantity} ${ticketLabel} left`;
  }

  if (category.availability === 'upcoming') {
    return category.salesStartAt
      ? `Sales open ${new Date(category.salesStartAt).toLocaleString()}`
      : 'Sales opening soon';
  }

  return category.availability === 'ended' ? 'Sales ended' : 'Sold out';
  termsAndConditions?: string | null;
  bannerUrl?: string | null;
  galleryUrls?: string[];
  startDate?: string;
  endDate?: string;
  schedule: Array<{
    title: string;
    startTime: string;
    endTime?: string;
    description?: string;
  }>;
  venue?: {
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
    refetchInterval: 30_000,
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
          description={
            eventQuery.error instanceof Error
              ? eventQuery.error.message
              : 'Something went wrong while fetching event details.'
          }
        />
      </div>
    );
  }

  const venue = eventQuery.data.venue;
  const mapLocation = [venue.name, venue.address, venue.city, venue.country]
    .filter(Boolean)
    .join(', ');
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
        <h2 className="text-xl font-semibold text-white">Ticket categories</h2>
        {eventQuery.data.ticketCategories.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {eventQuery.data.ticketCategories.map((category) => (
              <article
                key={category.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-5"
              >
                <h3 className="font-semibold text-white">{category.name}</h3>
                {category.description && (
                  <p className="mt-2 text-sm leading-6 text-slate-400">{category.description}</p>
                )}
                <p className="mt-4 text-lg font-semibold text-indigo-300">
                  {category.currency}{' '}
                  {category.price.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  <span className="ml-1 text-xs font-normal text-slate-500">per ticket</span>
                </p>
                <p
                  className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                    ticketAvailabilityClasses[category.availability]
                  }`}
                >
                  {getTicketAvailabilityLabel(category)}
                </p>
              </article>
            ))}
          </div>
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
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {event.title}
            </h1>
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

          {/* 9. Event Schedule */}
          <section className="glass-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
              <Calendar className="h-4 w-4" />
              <h2>Event Schedule</h2>
            </div>
            {event.schedule.length > 0 ? (
              <ol className="space-y-3">
                {event.schedule.map((item, index) => (
                  <li
                    key={`${item.startTime}-${index}`}
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                  >
                    <p className="text-xs font-medium text-indigo-300">
                      <time dateTime={item.startTime}>{formatEventDateTime(item.startTime)}</time>
                      {item.endTime && ` - ${formatEventDateTime(item.endTime)}`}
                    </p>
                    <h3 className="mt-1 font-semibold text-white">{item.title}</h3>
                    {item.description && (
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-400">
                        {item.description}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-400">The event schedule will be announced soon.</p>
            )}
          </section>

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

          <section className="glass-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
              <FileText className="h-4 w-4" />
              <h2>Terms &amp; Conditions</h2>
            </div>
            {event.termsAndConditions ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                {event.termsAndConditions}
              </p>
            ) : (
              <p className="text-sm text-slate-400">
                No event-specific terms and conditions have been provided.
              </p>
            )}
          </section>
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
