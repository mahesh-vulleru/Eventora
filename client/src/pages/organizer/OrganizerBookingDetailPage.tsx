import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CreditCard,
  Mail,
  Phone,
  RefreshCw,
  Ticket,
  User,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse, BookingStatus } from '@/types';

interface BookingDetailPayload {
  booking: {
    _id: string;
    bookingReference: string;
    status: BookingStatus;
    subtotal: number;
    discountAmount: number;
    totalAmount: number;
    currency: string;
    couponCode: string | null;
    createdAt: string;
    event: {
      _id: string;
      title: string;
      slug: string;
      startDate?: string;
      venue?: { name?: string; city?: string; country?: string; isOnline?: boolean } | null;
    };
    customer: {
      _id: string;
      name: string;
      email: string;
      phone: string | null;
    } | null;
    items: Array<{
      ticketTypeName: string;
      quantity: number;
      unitPrice: number;
    }>;
  };
  tickets: Array<{
    _id: string;
    ticketCode: string;
    attendeeName: string;
    attendeeEmail: string;
    status: string;
    checkedInAt: string | null;
    ticketTypeName: string;
  }>;
  payments: Array<{
    _id: string;
    provider: string;
    providerOrderId?: string;
    providerPaymentId?: string;
    amount: number;
    currency: string;
    status: string;
    createdAt: string;
  }>;
  refunds: Array<{
    _id: string;
    amount: number;
    reason?: string;
    status: string;
    processedAt?: string;
    createdAt: string;
  }>;
}

const formatCurrency = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency || 'INR'} ${amount}`;
  }
};

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
};

export const OrganizerBookingDetailPage: React.FC = () => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { user, isAuthenticated } = useAuth();
  const canFetch =
    isAuthenticated &&
    Boolean(localStorage.getItem('eventora_token')) &&
    user?.role === 'organizer' &&
    Boolean(bookingId);

  const detailQuery = useQuery({
    queryKey: ['organizer-booking-detail', user?.id, bookingId],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<BookingDetailPayload>>(
        `/organizer/bookings/${encodeURIComponent(bookingId!)}`
      );
      if (!data.data) {
        throw new Error(data.message || 'Booking details were not returned.');
      }
      return data.data;
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/organizer/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-300 hover:text-indigo-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Event Bookings
        </Link>
      </div>

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to view booking details.
        </div>
      ) : detailQuery.isPending ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-32 animate-pulse rounded-2xl bg-slate-900/50" />
          ))}
        </div>
      ) : detailQuery.isError ? (
        <div className="glass-card rounded-2xl border border-rose-500/30 p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-7 w-7 text-rose-400" aria-hidden="true" />
          <p className="text-sm text-rose-300">{detailQuery.error.message}</p>
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : (
        (() => {
          const { booking, tickets, payments, refunds } = detailQuery.data;
          return (
            <div className="space-y-6">
              <section className="glass-card rounded-2xl border border-slate-800 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-indigo-300">
                      Booking Reference: {booking.bookingReference}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold text-white">{booking.event.title}</h1>
                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      Booked on {formatDateTime(booking.createdAt)}
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold capitalize text-indigo-200">
                    {booking.status}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 border-t border-slate-800 pt-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-400">Subtotal</p>
                    <p className="font-semibold text-white">
                      {formatCurrency(booking.subtotal, booking.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">
                      Discount {booking.couponCode ? `(${booking.couponCode})` : ''}
                    </p>
                    <p className="font-semibold text-emerald-300">
                      -{formatCurrency(booking.discountAmount, booking.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Total Paid</p>
                    <p className="text-lg font-bold text-white">
                      {formatCurrency(booking.totalAmount, booking.currency)}
                    </p>
                  </div>
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
                    <User className="h-4 w-4" aria-hidden="true" />
                    <h2>Customer Details</h2>
                  </div>
                  {booking.customer ? (
                    <div className="space-y-2 text-sm text-slate-300">
                      <p className="font-semibold text-white">{booking.customer.name}</p>
                      <p className="flex items-center gap-2 text-xs text-slate-400">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {booking.customer.email}
                      </p>
                      {booking.customer.phone && (
                        <p className="flex items-center gap-2 text-xs text-slate-400">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {booking.customer.phone}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Customer record unavailable.</p>
                  )}
                </section>

                <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    <h2>Payment &amp; Refund Details</h2>
                  </div>
                  {payments.length === 0 ? (
                    <p className="text-xs text-slate-400">No payment records linked to this booking.</p>
                  ) : (
                    <div className="space-y-2">
                      {payments.map((p) => (
                        <div
                          key={p._id}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold capitalize text-white">
                              {p.provider} • {p.status}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400">
                              {p.providerPaymentId || p.providerOrderId || p._id}
                            </p>
                          </div>
                          <span className="font-semibold text-white">
                            {formatCurrency(p.amount, p.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {refunds.length > 0 && (
                    <div className="space-y-2 border-t border-slate-800 pt-3">
                      <p className="text-xs font-semibold text-amber-300">Refunds</p>
                      {refunds.map((r) => (
                        <div
                          key={r._id}
                          className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="capitalize text-amber-200">Status: {r.status}</p>
                            {r.reason && <p className="text-slate-400">{r.reason}</p>}
                          </div>
                          <span className="font-semibold text-white">
                            {formatCurrency(r.amount, booking.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-indigo-300">
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <h2>Issued Tickets ({tickets.length})</h2>
                </div>
                {tickets.length === 0 ? (
                  <p className="text-xs text-slate-400">No tickets issued for this booking.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {tickets.map((t) => (
                      <div
                        key={t._id}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-white">{t.ticketCode}</span>
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 capitalize text-slate-200">
                            {t.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-slate-300">
                          {t.attendeeName} ({t.attendeeEmail})
                        </p>
                        <p className="text-slate-400">
                          Category: {t.ticketTypeName}
                          {t.checkedInAt ? ` • Checked in ${formatDateTime(t.checkedInAt)}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          );
        })()
      )}
    </div>
  );
};
