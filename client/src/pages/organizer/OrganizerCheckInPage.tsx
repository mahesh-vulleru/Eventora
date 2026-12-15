import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CheckInReportEvent {
  _id: string;
  title: string;
  slug: string;
  startDate?: string;
}

interface EventBreakdownItem {
  eventId: string;
  title: string;
  totalEligible: number;
  checkedIn: number;
  remaining: number;
  cancelledOrExpired: number;
  checkInRate: number;
}

interface CheckInAttemptLog {
  _id: string;
  createdAt: string;
  metadata?: {
    result?: string;
    ticketCode?: string;
    method?: string;
  };
}

interface CheckInReportsPayload {
  summary: {
    totalEligible: number;
    checkedIn: number;
    remaining: number;
    cancelledOrExpired: number;
    checkInRate: number;
  };
  events: CheckInReportEvent[];
  eventBreakdown: EventBreakdownItem[];
  recentAttempts: CheckInAttemptLog[];
}

interface AttendeeSearchRecord {
  _id: string;
  ticketCode: string;
  attendeeName: string;
  attendeeEmail: string;
  status: 'valid' | 'checked_in' | 'cancelled' | 'expired';
  checkedInAt: string | null;
  event: { _id: string; title: string } | null;
  ticketCategory: { _id: string; name: string } | null;
}

interface CheckedInTicketResponse {
  _id: string;
  ticketCode: string;
  attendeeName: string;
  attendeeEmail: string;
  checkedInAt: string;
  eventId?: { title: string } | string;
  ticketTypeId?: { name: string } | string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorInstance;
  }
}

export const OrganizerCheckInPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [selectedEventId, setSelectedEventId] = useState('');
  const [scanInput, setScanInput] = useState('');
  const [attendeeSearchInput, setAttendeeSearchInput] = useState('');
  const [attendeeSearchTerm, setAttendeeSearchTerm] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<string>('');

  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const reportsQuery = useQuery({
    queryKey: ['organizer-checkin-reports', user?.id, selectedEventId],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CheckInReportsPayload>>('/checkin/reports', {
        params: selectedEventId ? { eventId: selectedEventId } : {},
      });
      if (!data.data) {
        throw new Error(data.message || 'Check-in report was not returned.');
      }
      return data.data;
    },
  });

  const attendeeLookupQuery = useQuery({
    queryKey: ['organizer-checkin-lookup', user?.id, selectedEventId, attendeeSearchTerm],
    enabled: canFetch && attendeeSearchTerm.length > 0,
    queryFn: async () => {
      const { data } = await apiClient.get<
        ApiResponse<{ attendees: AttendeeSearchRecord[] }>
      >('/organizer/attendees', {
        params: {
          search: attendeeSearchTerm,
          limit: 10,
          ...(selectedEventId ? { eventId: selectedEventId } : {}),
        },
      });
      return data.data?.attendees ?? [];
    },
  });

  const checkinMutation = useMutation({
    mutationFn: async ({
      value,
      method,
    }: {
      value: string;
      method: 'qr' | 'manual';
    }) => {
      const trimmed = value.trim();
      if (!trimmed) {
        throw new Error('Enter or scan a ticket code.');
      }
      const isJson = trimmed.startsWith('{');
      const { data } = await apiClient.post<ApiResponse<CheckedInTicketResponse>>('/checkin/scan', {
        ...(isJson ? { qrPayload: trimmed } : { ticketCode: trimmed }),
        ...(selectedEventId ? { eventId: selectedEventId } : {}),
        method,
      });
      if (!data.data) {
        throw new Error(data.message || 'Check-in failed.');
      }
      return data.data;
    },
    onSuccess: async (ticket) => {
      const eventTitle =
        typeof ticket.eventId === 'object' && ticket.eventId?.title ? ` • ${ticket.eventId.title}` : '';
      setFeedback({
        type: 'success',
        message: `Checked in ${ticket.attendeeName} (${ticket.ticketCode}${eventTitle}).`,
      });
      setScanInput('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-checkin-reports'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-checkin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-checkin-lookup'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-attendees'] }),
      ]);
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const stopCamera = (): void => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraActive) return;

    const Detector = window.BarcodeDetector;
    if (!Detector) {
      setCameraMessage(
        'Live QR auto-detection is not supported in this browser. Use manual QR/ticket code entry below.'
      );
      return;
    }

    const detector = new Detector({ formats: ['qr_code'] });
    const intervalId = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || checkinMutation.isPending) return;
      void detector
        .detect(video)
        .then((codes) => {
          const rawValue = codes[0]?.rawValue?.trim();
          if (rawValue && rawValue !== lastScannedRef.current) {
            lastScannedRef.current = rawValue;
            setScanInput(rawValue);
            checkinMutation.mutate({ value: rawValue, method: 'qr' });
          }
        })
        .catch(() => {
          // ignore transient frame decode errors
        });
    }, 600);

    return () => window.clearInterval(intervalId);
  }, [cameraActive, checkinMutation.isPending, checkinMutation.mutate]);

  const startCamera = async (): Promise<void> => {
    setCameraMessage(null);
    lastScannedRef.current = '';
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMessage('Camera access is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraMessage('Camera permission denied or no camera found. Use code entry below.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">QR Check-In &amp; Gate Operations</h1>
          <p className="mt-1 text-sm text-slate-400">
            Scan QR tickets, run manual attendee check-ins, prevent duplicates, and track live totals.
          </p>
        </div>

        {canFetch && (
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            aria-label="Scope check-in to event"
            className="rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none"
          >
            <option value="">All My Events</option>
            {(reportsQuery.data?.events ?? []).map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to scan tickets and view check-in reports.
        </div>
      ) : (
        <>
          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                feedback.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Check-In Reports Summary (ORG-31) */}
          {reportsQuery.isPending ? (
            <div className="grid gap-4 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="glass-card h-24 animate-pulse rounded-2xl bg-slate-900/50" />
              ))}
            </div>
          ) : reportsQuery.isError ? (
            <div className="glass-card rounded-2xl border border-rose-500/30 p-5 flex items-center justify-between">
              <span className="text-sm text-rose-300">{reportsQuery.error.message}</span>
              <button
                type="button"
                onClick={() => void reportsQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="glass-card rounded-2xl border border-slate-800 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">Eligible Tickets</p>
                <p className="mt-1 text-2xl font-bold text-white">
                  {reportsQuery.data.summary.totalEligible}
                </p>
              </div>
              <div className="glass-card rounded-2xl border border-slate-800 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">Checked In</p>
                <p className="mt-1 text-2xl font-bold text-emerald-300">
                  {reportsQuery.data.summary.checkedIn}
                </p>
              </div>
              <div className="glass-card rounded-2xl border border-slate-800 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">Remaining</p>
                <p className="mt-1 text-2xl font-bold text-amber-300">
                  {reportsQuery.data.summary.remaining}
                </p>
              </div>
              <div className="glass-card rounded-2xl border border-slate-800 p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">Check-In Rate</p>
                <p className="mt-1 text-2xl font-bold text-indigo-300">
                  {reportsQuery.data.summary.checkInRate}%
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* QR Scanner (ORG-28 & ORG-30) */}
            <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-base font-semibold text-white">
                  <QrCode className="h-5 w-5 text-indigo-300" aria-hidden="true" />
                  <h2>QR Ticket Scanner</h2>
                </div>
                <button
                  type="button"
                  onClick={() => (cameraActive ? stopCamera() : void startCamera())}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:border-indigo-400"
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Stop Camera
                    </>
                  ) : (
                    <>
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      Start Camera
                    </>
                  )}
                </button>
              </div>

              {cameraMessage && (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  {cameraMessage}
                </p>
              )}

              <div className={cameraActive ? 'overflow-hidden rounded-xl border border-slate-700' : 'hidden'}>
                <video ref={videoRef} className="h-56 w-full bg-black object-cover" muted playsInline />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  checkinMutation.mutate({ value: scanInput, method: 'qr' });
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="Scan QR JSON or enter ticket code (e.g. TCK-...)"
                  aria-label="Ticket code or QR payload"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={checkinMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                >
                  {checkinMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  Verify
                </button>
              </form>
            </section>

            {/* Manual Attendee Check-In (ORG-29) */}
            <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-semibold text-white">
                <UserCheck className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                <h2>Manual Attendee Check-In</h2>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAttendeeSearchTerm(attendeeSearchInput.trim());
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={attendeeSearchInput}
                    onChange={(e) => setAttendeeSearchInput(e.target.value)}
                    placeholder="Find attendee by name, email, or ticket code..."
                    aria-label="Find attendee for manual check-in"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/70 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-white hover:border-indigo-400"
                >
                  Find
                </button>
              </form>

              {!attendeeSearchTerm ? (
                <p className="text-xs text-slate-400">
                  Search for an attendee above to perform a manual check-in at the gate.
                </p>
              ) : attendeeLookupQuery.isPending ? (
                <p className="text-xs text-slate-400">Searching attendees...</p>
              ) : attendeeLookupQuery.isError ? (
                <p className="text-xs text-rose-400">{attendeeLookupQuery.error.message}</p>
              ) : attendeeLookupQuery.data.length === 0 ? (
                <p className="text-xs text-slate-400">No matching attendees found.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {attendeeLookupQuery.data.map((att) => (
                    <div
                      key={att._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">{att.attendeeName}</p>
                        <p className="text-slate-400">
                          {att.attendeeEmail} • <span className="font-mono">{att.ticketCode}</span>
                        </p>
                      </div>
                      {att.status === 'checked_in' ? (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 font-medium text-emerald-300">
                          Checked In
                        </span>
                      ) : att.status === 'valid' ? (
                        <button
                          type="button"
                          disabled={checkinMutation.isPending}
                          onClick={() =>
                            checkinMutation.mutate({ value: att.ticketCode, method: 'manual' })
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          Check In
                        </button>
                      ) : (
                        <span className="rounded-full bg-rose-500/15 px-2.5 py-1 capitalize text-rose-300">
                          {att.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Per-Event Breakdown & Recent Attempts */}
          {reportsQuery.data && reportsQuery.data.eventBreakdown.length > 0 && (
            <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-semibold text-white">Event Check-In Breakdown</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="pb-2 font-medium">Event</th>
                      <th className="pb-2 font-medium">Eligible</th>
                      <th className="pb-2 font-medium">Checked In</th>
                      <th className="pb-2 font-medium">Remaining</th>
                      <th className="pb-2 font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-slate-200">
                    {reportsQuery.data.eventBreakdown.map((row) => (
                      <tr key={row.eventId}>
                        <td className="py-2.5 font-medium text-white">{row.title}</td>
                        <td className="py-2.5">{row.totalEligible}</td>
                        <td className="py-2.5 text-emerald-300">{row.checkedIn}</td>
                        <td className="py-2.5 text-amber-300">{row.remaining}</td>
                        <td className="py-2.5">{row.checkInRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
