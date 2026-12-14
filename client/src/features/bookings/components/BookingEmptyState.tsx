import React from 'react';
import { CalendarCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';

interface BookingEmptyStateProps {
  hasFilters?: boolean;
  onResetFilters?: () => void;
}

export const BookingEmptyState: React.FC<BookingEmptyStateProps> = ({
  hasFilters = false,
  onResetFilters,
}) => {
  return (
    <EmptyState
      icon={CalendarCheck}
      title={hasFilters ? 'No matching bookings' : 'No bookings yet'}
      description={
        hasFilters
          ? 'Try adjusting your search or status filter to find your bookings.'
          : 'You have not booked any events yet. Explore upcoming events to reserve your spot.'
      }
      action={
        hasFilters && onResetFilters ? (
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-4 py-2 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/25"
          >
            Clear Filters
          </button>
        ) : (
          <Link
            to="/events"
            className="inline-block rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Discover Events
          </Link>
        )
      }
    />
  );
};
