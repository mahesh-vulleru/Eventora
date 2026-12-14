import React from 'react';
import { Calendar, Image as ImageIcon, MapPin, Ticket } from 'lucide-react';
import { BookingStatusBadge } from './BookingStatusBadge';

export interface CustomerBookingItem {
  _id: string;
  bookingReference: string;
  status: string;
  totalAmount: number;
  currency?: string;
  createdAt: string;
  items?: Array<{
    ticketTypeId?: { name?: string } | string;
    quantity: number;
    unitPrice: number;
  }>;
  eventId?: {
    title?: string;
    slug?: string;
    bannerUrl?: string;
    startDate?: string;
    venue?: {
      name?: string;
      city?: string;
    };
  };
}

interface BookingCardProps {
  booking: CustomerBookingItem;
}

const formatDate = (iso?: string): string => {
  if (!iso) return 'TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBA';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
};

export const BookingCard: React.FC<BookingCardProps> = ({ booking }) => {
  const eventTitle = booking.eventId?.title ?? 'Event';
  const venueName = booking.eventId?.venue?.name
    ? [booking.eventId.venue.name, booking.eventId.venue.city].filter(Boolean).join(', ')
    : 'Venue TBA';
  const totalQty = booking.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const firstCategory = booking.items?.[0]?.ticketTypeId;
  const categoryName =
    typeof firstCategory === 'object' && firstCategory?.name ? firstCategory.name : 'Standard';

  return (
    <article className="glass-card overflow-hidden rounded-2xl transition-all hover:border-indigo-400/30">
      <div className="flex flex-col sm:flex-row">
        <div className="sm:w-44 shrink-0 bg-slate-900/80">
          {booking.eventId?.bannerUrl ? (
            <img
              src={booking.eventId.bannerUrl}
              alt={eventTitle}
              className="h-40 w-full object-cover sm:h-full"
              loading="lazy"
            />
          ) : (
            <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-purple-900/30 to-indigo-900/30 text-indigo-300/60 sm:h-full">
              <ImageIcon className="h-8 w-8" />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-xs text-indigo-300">{booking.bookingReference}</p>
              <h3 className="mt-1 text-lg font-bold text-white">{eventTitle}</h3>
            </div>
            <BookingStatusBadge status={booking.status} />
          </div>

          <div className="grid gap-2 text-xs text-slate-400 sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-indigo-400" />
              <span>{formatDate(booking.eventId?.startDate)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-indigo-400" />
              <span>{venueName}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Ticket className="h-3.5 w-3.5 text-purple-400" />
              <span>
                {categoryName} × {totalQty}
              </span>
            </div>
            <div>Booked on {formatDate(booking.createdAt)}</div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
            <span className="text-xs text-slate-400">Total Amount</span>
            <span className="text-base font-bold text-white">
              {booking.currency ?? 'INR'} {booking.totalAmount}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
