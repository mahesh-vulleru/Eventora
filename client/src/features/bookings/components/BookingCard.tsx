import React from 'react';
import { Calendar, ExternalLink, FileText, Image as ImageIcon, MapPin, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookingStatusBadge } from './BookingStatusBadge';

export interface CustomerBookingItem {
  _id: string;
  bookingReference: string;
  status: string;
  refundStatus?: 'none' | 'pending' | 'processing' | 'completed' | 'failed';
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9] pt-3">
            <div>
              <span className="text-xs text-[#5E5A52]">Total Amount: </span>
              <span className="text-base font-bold text-[#1A1A1A]">
                {booking.currency ?? 'INR'} {booking.totalAmount}
              </span>
              <span className="ml-3 text-[11px] text-[#5E5A52]">
                Refund:{' '}
                <strong className="capitalize text-[#1A1A1A]">
                  {booking.refundStatus && booking.refundStatus !== 'none'
                    ? booking.refundStatus
                    : 'Not Requested'}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled
                title="Invoice download API not yet connected"
                className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#FAF6EE] px-2.5 py-1.5 text-xs font-medium text-[#5E5A52] opacity-70"
              >
                <FileText className="h-3.5 w-3.5" />
                Invoice
              </button>
              <Link
                to={`/app/bookings/${booking._id}`}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1B3B2B] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
              >
                View Details
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
