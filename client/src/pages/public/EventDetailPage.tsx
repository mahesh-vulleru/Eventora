import React from 'react';
import { Ticket } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface EventDetails {
  title: string;
  description: string;
  ticketCategories: Array<{
    id: string;
    name: string;
    description?: string;
    price: number;
    currency: string;
  }>;
}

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

  return (
    <article className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <header className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-300">
          Event details
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{eventQuery.data.title}</h1>
      </header>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
        <h2 className="text-xl font-semibold text-white">About this event</h2>
        <p className="mt-4 whitespace-pre-line leading-7 text-slate-300">
          {eventQuery.data.description}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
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
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-400">
            No ticket categories are listed for this event yet.
          </p>
        )}
      </section>
    </article>
  );
};

