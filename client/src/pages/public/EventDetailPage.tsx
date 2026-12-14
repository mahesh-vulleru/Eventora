import React from 'react';
import { Ticket } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';

export const EventDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <EmptyState
        icon={Ticket}
        title={`Event Detail: ${slug ?? 'unknown'}`}
        description="Event details, ticket tiers, and checkout flow will be hydrated from GET /api/v1/events/:slug."
      />
    </div>
  );
};

