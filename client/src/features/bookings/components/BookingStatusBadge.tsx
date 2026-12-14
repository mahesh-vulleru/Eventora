import React from 'react';
import { cn } from '@/utils/cn';

export type BookingStatus = 'confirmed' | 'pending' | 'cancelled' | 'failed' | 'refunded';

interface BookingStatusBadgeProps {
  status: string;
}

const STATUS_STYLES: Record<string, string> = {
  confirmed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  refunded: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
};

export const BookingStatusBadge: React.FC<BookingStatusBadgeProps> = ({ status }) => {
  const normalized = status.toLowerCase();
  const style =
    STATUS_STYLES[normalized] ?? 'bg-slate-500/15 text-slate-300 border-slate-500/30';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize',
        style
      )}
    >
      {normalized}
    </span>
  );
};
