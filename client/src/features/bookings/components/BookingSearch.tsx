import React from 'react';
import { Search } from 'lucide-react';

interface BookingSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export const BookingSearch: React.FC<BookingSearchProps> = ({ value, onChange }) => {
  return (
    <div className="relative flex-1 min-w-[220px]">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search by event name or booking reference..."
        aria-label="Search bookings"
        className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none focus:border-indigo-400"
      />
    </div>
  );
};
