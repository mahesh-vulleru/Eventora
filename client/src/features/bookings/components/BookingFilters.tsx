import React from 'react';

interface BookingFiltersProps {
  status: string;
  onStatusChange: (status: string) => void;
  sortOrder: 'newest' | 'oldest';
  onSortChange: (sort: 'newest' | 'oldest') => void;
}

export const BookingFilters: React.FC<BookingFiltersProps> = ({
  status,
  onStatusChange,
  sortOrder,
  onSortChange,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
        aria-label="Filter by booking status"
        className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-400"
      >
        <option value="all">All Statuses</option>
        <option value="confirmed">Confirmed</option>
        <option value="pending">Pending</option>
        <option value="cancelled">Cancelled</option>
        <option value="failed">Failed</option>
        <option value="refunded">Refunded</option>
      </select>

      <select
        value={sortOrder}
        onChange={(e) => onSortChange(e.target.value as 'newest' | 'oldest')}
        aria-label="Sort bookings"
        className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-400"
      >
        <option value="newest">Newest First</option>
        <option value="oldest">Oldest First</option>
      </select>
    </div>
  );
};
