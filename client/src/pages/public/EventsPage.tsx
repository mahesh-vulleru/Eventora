import React from 'react';
import { CalendarSearch } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';

export const EventsPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Discover Events</h1>
        <p className="mt-2 text-sm text-slate-400">
          Event discovery catalog — ready to connect to <code className="text-indigo-300">GET /api/v1/events</code>.
        </p>
      </div>
      <EmptyState
        icon={CalendarSearch}
        title="Event Catalog Integration Ready"
        description="This public discovery view is scaffolded for Phase 2. Connect the events API to list live concerts, conferences, and workshops."
      />
    </div>
  );
};

