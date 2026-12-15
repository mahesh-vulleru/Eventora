import React, { useEffect, useState } from 'react';
import { CalendarDays, MapPin, AlertCircle, Clock, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface UpcomingEvent {
  id: string;
  title: string;
  slug: string;
  startDate: string;
  endDate: string;
  venue: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
    streamUrl?: string;
  };
  status: string;
}

interface UpcomingEventsResponse {
  events: UpcomingEvent[];
  count: number;
}

export const UpcomingEventsCard: React.FC = () => {
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchUpcomingEvents = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get<
          ApiResponse<UpcomingEventsResponse> & Partial<UpcomingEventsResponse>
        >('/organizer/my/upcoming-events');
        const payload = response.data.data ?? response.data;
        setUpcomingEvents(payload.events ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch upcoming events');
        setUpcomingEvents([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUpcomingEvents();
  }, []);

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatVenue = (venue: UpcomingEvent['venue']) => {
    if (venue.isOnline) {
      return 'Online Event';
    }
    const parts = [venue.name, venue.city, venue.country].filter(Boolean);
    return parts.join(', ') || 'Venue TBD';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published':
        return 'text-emerald-400 bg-emerald-500/10';
      case 'draft':
        return 'text-slate-400 bg-slate-500/10';
      case 'cancelled':
        return 'text-rose-400 bg-rose-500/10';
      case 'completed':
        return 'text-indigo-400 bg-indigo-500/10';
      default:
        return 'text-slate-400 bg-slate-500/10';
    }
  };

  if (isLoading) {
    return (
      <div className="glass-card rounded-2xl p-5 animate-pulse">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="h-3 w-32 bg-slate-800/50 rounded mb-2" />
            <div className="h-5 w-20 bg-slate-800/50 rounded" />
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/50" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-slate-800/50" />
              <div className="flex-1 space-y-1">
                <div className="h-4 w-3/4 bg-slate-800/50 rounded" />
                <div className="h-3 w-1/2 bg-slate-800/50 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card rounded-2xl p-5 border border-rose-500/30">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-rose-400">Upcoming Events</p>
            <p className="mt-2 text-2xl font-bold text-rose-400">—</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-rose-400">{error}</p>
      </div>
    );
  }

  if (upcomingEvents.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Upcoming Events</p>
            <p className="mt-2 text-2xl font-bold text-white">0</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-300">
            <CalendarDays className="h-5 w-5" />
          </div>
        </div>
        <p className="text-xs text-slate-400">No upcoming published events</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Upcoming Events</p>
          <p className="mt-2 text-2xl font-bold text-white">{upcomingEvents.length}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/organizer/events"
            className="text-xs font-medium text-indigo-300 hover:text-indigo-200"
          >
            Manage
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-300">
            <CalendarDays className="h-5 w-5" />
          </div>
        </div>
      </div>
      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
        {upcomingEvents.map((event) => (
          <Link
            key={event.id}
            to={`/events/${encodeURIComponent(event.slug)}`}
            className="flex items-start gap-3 p-3 rounded-lg bg-slate-800/30 border border-slate-700/50 hover:border-amber-400/30 transition-colors"
          >
            <div className="flex-shrink-0 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-500/10 text-amber-300">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h4 className="inline-flex items-center gap-1 font-medium text-white truncate">
                  <span className="truncate">{event.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                </h4>
                <span className={`flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(event.status)}`}>
                  {event.status}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                <Clock className="h-3 w-3 flex-shrink-0" />
                <span>{formatDateTime(event.startDate)}</span>
                {event.endDate && (
                  <>
                    <span className="text-slate-600">–</span>
                    <span>{new Date(event.endDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                  </>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{formatVenue(event.venue)}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {upcomingEvents.length > 3 && (
        <p className="mt-3 text-xs text-slate-500 text-center">
          Showing {Math.min(upcomingEvents.length, 10)} of {upcomingEvents.length} upcoming events
        </p>
      )}
    </div>
  );
};