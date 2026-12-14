import React, { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, TicketCheck, AlertCircle, Loader2, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import { EmptyState } from '@/components/common/EmptyState';
import type { ApiResponse } from '@/types';

interface Venue {
  name: string;
  address: string;
  city: string;
  country: string;
  isOnline: boolean;
  streamUrl?: string | null;
}

interface ScheduleItem {
  title: string;
  startTime: string;
  endTime?: string;
  description?: string;
}

interface EventData {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bannerUrl: string | null;
  startDate: string;
  endDate: string;
  venue: Venue | null;
  schedule: ScheduleItem[];
}

interface BookingData {
  bookingId: string;
  bookingReference: string;
  bookingStatus: string;
  event: EventData;
}

interface UpcomingBookingsResponse {
  bookings: BookingData[];
  count: number;
}

const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatTime = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-400">
          <TicketCheck className="h-3 w-3" aria-hidden="true" />
          Confirmed
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-400">
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          Pending
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2.5 py-1 text-xs font-medium text-slate-400">
          {status}
        </span>
      );
  }
};

export const UpcomingEventsSection: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetchBookings = isAuthenticated && hasToken;

  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(canFetchBookings);
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(!canFetchBookings);

  useEffect(() => {
    if (!canFetchBookings) {
      return;
    }

    const fetchUpcomingBookings = async () => {
      try {
        setIsLoading(true);
        setError(null);
        setNeedsLogin(false);
        const response = await apiClient.get<ApiResponse<UpcomingBookingsResponse>>('/bookings/my');
        const result = response.data.data;
        if (!result) {
          throw new Error(response.data.message || 'Upcoming bookings were not returned.');
        }
        setBookings(result.bookings);
        setCount(result.count);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch upcoming events';
        if (message.toLowerCase().includes('authentication') || message.toLowerCase().includes('token')) {
          localStorage.removeItem('eventora_token');
          setNeedsLogin(true);
        } else {
          setError(message);
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchUpcomingBookings();
  }, [canFetchBookings]);

  if (needsLogin) {
    return (
      <section className="glass-card rounded-2xl p-6 text-center space-y-3">
        <h2 className="text-xl font-semibold">Upcoming Events</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Sign in with your Eventora account to view your upcoming bookings and tickets.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#C9A45C] to-[#9B7835] px-5 py-2.5 text-sm font-semibold text-[#101010] shadow-lg shadow-[#C9A45C]/20 hover:opacity-95"
        >
          Sign In to View Bookings
        </Link>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">Upcoming Events</h2>
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-800/50">
            <Loader2 className="h-4 w-4 text-indigo-400 animate-spin" aria-hidden="true" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card rounded-2xl p-5 animate-pulse">
              <div className="h-4 w-3/4 bg-slate-800/50 rounded mb-3" />
              <div className="h-3 w-1/2 bg-slate-800/50 rounded mb-2" />
              <div className="h-3 w-1/3 bg-slate-800/50 rounded" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">Upcoming Events</h2>
          <span className="text-sm text-rose-400">{error}</span>
        </div>
        <EmptyState
          icon={AlertCircle}
          title="Unable to load events"
          description="Please try again later or check your connection."
        />
      </section>
    );
  }

  if (count === 0) {
    return (
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-white">Upcoming Events</h2>
        <EmptyState
          icon={Calendar}
          title="No upcoming events"
          description="You haven't booked any upcoming events yet. Explore events and book your tickets!"
        />
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">
          Upcoming Events <span className="text-sm font-normal text-slate-400">({count})</span>
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {bookings.map((booking) => {
          const event = booking.event;
          const firstSchedule = event.schedule[0];
          const venue = event.venue;

          return (
            <article
              key={booking.bookingId}
              className="glass-card rounded-2xl p-5 transition-all hover:border-indigo-400/30 group"
            >
              {event.bannerUrl && (
                <div className="relative mb-4 rounded-xl overflow-hidden aspect-video">
                  <img
                    src={event.bannerUrl}
                    alt={event.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
              )}
              <div className="space-y-3">
                <h3 className="font-semibold text-white line-clamp-1">{event.title}</h3>
                <p className="text-sm text-slate-400 line-clamp-2">{event.summary}</p>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Calendar className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>{formatDate(event.startDate)}</span>
                    {firstSchedule && (
                      <>
                        <span className="text-slate-500">•</span>
                        <Clock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{formatTime(firstSchedule.startTime)}</span>
                      </>
                    )}
                  </div>

                  {venue && (
                    <div className="flex items-center gap-2 text-slate-300">
                      <MapPin className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {venue.name}{' '}
                        {venue.city && `, ${venue.city}`}
                        {venue.country && `, ${venue.country}`}
                        {venue.isOnline && ' (Online)'}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                    {getStatusBadge(booking.bookingStatus)}
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      Ref: {booking.bookingReference}
                      <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};