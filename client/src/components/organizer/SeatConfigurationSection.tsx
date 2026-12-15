import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Grid3X3, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

export interface SeatingSectionConfig {
  name: string;
  rows: number;
  seatsPerRow: number;
  ticketTypeId?: string;
  blockedSeats: string[];
}

interface SeatingConfigResponse {
  hasAssignedSeating: boolean;
  sections: SeatingSectionConfig[];
  totalSeats: number;
  availableSeats: number;
}

interface SeatConfigurationSectionProps {
  eventId: string;
  eventTitle: string;
}

const getRowLabel = (rowIndex: number): string => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (rowIndex < 26) return alphabet[rowIndex];
  const first = alphabet[Math.floor(rowIndex / 26) - 1];
  const second = alphabet[rowIndex % 26];
  return `${first}${second}`;
};

export const SeatConfigurationSection: React.FC<SeatConfigurationSectionProps> = ({
  eventId,
  eventTitle,
}) => {
  const queryClient = useQueryClient();
  const [hasAssignedSeating, setHasAssignedSeating] = useState(false);
  const [sections, setSections] = useState<SeatingSectionConfig[]>([]);
  const [selectedSectionIdx, setSelectedSectionIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const seatingQuery = useQuery({
    queryKey: ['organizer-event-seating', eventId],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<SeatingConfigResponse>>(
        `/events/${encodeURIComponent(eventId)}/seating`
      );
      if (!data.data) {
        throw new Error(data.message || 'Seating configuration was not returned.');
      }
      return data.data;
    },
  });

  useEffect(() => {
    if (seatingQuery.data) {
      setHasAssignedSeating(seatingQuery.data.hasAssignedSeating);
      setSections(seatingQuery.data.sections ?? []);
    }
  }, [seatingQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cleaned = sections.map((sec) => ({
        name: sec.name.trim(),
        rows: Math.max(1, Math.min(50, Number(sec.rows) || 1)),
        seatsPerRow: Math.max(1, Math.min(50, Number(sec.seatsPerRow) || 1)),
        ...(sec.ticketTypeId ? { ticketTypeId: sec.ticketTypeId } : {}),
        blockedSeats: sec.blockedSeats,
      }));
      if (hasAssignedSeating && cleaned.some((s) => !s.name)) {
        throw new Error('Every seating section must have a name.');
      }
      const { data } = await apiClient.put<ApiResponse<SeatingConfigResponse>>(
        `/events/${encodeURIComponent(eventId)}/seating`,
        { hasAssignedSeating, sections: cleaned }
      );
      if (!data.data) {
        throw new Error(data.message || 'Failed to save seating configuration.');
      }
      return data.data;
    },
    onSuccess: async (saved) => {
      setErrorMsg(null);
      setSuccessMsg(
        saved.hasAssignedSeating
          ? `Saved ${saved.availableSeats} assignable seats across ${saved.sections.length} section(s).`
          : 'Assigned seating disabled for this event.'
      );
      await queryClient.invalidateQueries({ queryKey: ['organizer-event-seating', eventId] });
    },
    onError: (err: Error) => {
      setSuccessMsg(null);
      setErrorMsg(err.message);
    },
  });

  const addSection = (): void => {
    const next = [
      ...sections,
      { name: `Section ${sections.length + 1}`, rows: 4, seatsPerRow: 8, blockedSeats: [] },
    ];
    setSections(next);
    setSelectedSectionIdx(next.length - 1);
  };

  const updateSection = (idx: number, patch: Partial<SeatingSectionConfig>): void => {
    setSections((prev) => prev.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec)));
  };

  const toggleBlockedSeat = (idx: number, seatId: string): void => {
    setSections((prev) =>
      prev.map((sec, i) => {
        if (i !== idx) return sec;
        const exists = sec.blockedSeats.includes(seatId);
        return {
          ...sec,
          blockedSeats: exists
            ? sec.blockedSeats.filter((s) => s !== seatId)
            : [...sec.blockedSeats, seatId],
        };
      })
    );
  };

  const totalSeats = sections.reduce((sum, sec) => sum + sec.rows * sec.seatsPerRow, 0);
  const blockedSeatsCount = sections.reduce((sum, sec) => sum + sec.blockedSeats.length, 0);
  const activeSection = sections[selectedSectionIdx] ?? sections[0];

  return (
    <div className="mt-4 space-y-4 border-t border-slate-800 pt-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-indigo-300">
          <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Seat Configuration — {eventTitle}</span>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-300">
          <input
            type="checkbox"
            checked={hasAssignedSeating}
            onChange={(e) => setHasAssignedSeating(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-indigo-500"
          />
          Enable Assigned Seating
        </label>
      </div>

      {seatingQuery.isPending ? (
        <p className="text-slate-400">Loading seating layout...</p>
      ) : seatingQuery.isError ? (
        <p role="alert" className="text-rose-400">
          {seatingQuery.error.message}
        </p>
      ) : (
        <>
          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-300"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {hasAssignedSeating && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-slate-400">
                  Total seats: <span className="font-semibold text-white">{totalSeats}</span> •
                  Assignable:{' '}
                  <span className="font-semibold text-emerald-300">
                    {Math.max(0, totalSeats - blockedSeatsCount)}
                  </span>{' '}
                  • Blocked: <span className="font-semibold text-amber-300">{blockedSeatsCount}</span>
                </p>
                <button
                  type="button"
                  onClick={addSection}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 font-medium text-indigo-300 hover:border-indigo-400"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Section
                </button>
              </div>

              {sections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-slate-400">
                  No seating sections added yet. Click &ldquo;Add Section&rdquo; to configure rows and seats.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {sections.map((sec, idx) => (
                      <div
                        key={idx}
                        className={`grid items-center gap-2 rounded-xl border p-2.5 sm:grid-cols-12 ${
                          idx === selectedSectionIdx
                            ? 'border-indigo-400/50 bg-slate-900/80'
                            : 'border-slate-800 bg-slate-900/40'
                        }`}
                      >
                        <input
                          type="text"
                          value={sec.name}
                          onFocus={() => setSelectedSectionIdx(idx)}
                          onChange={(e) => updateSection(idx, { name: e.target.value })}
                          placeholder="Section name"
                          aria-label="Section name"
                          className="sm:col-span-5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          max={26}
                          value={sec.rows}
                          onFocus={() => setSelectedSectionIdx(idx)}
                          onChange={(e) =>
                            updateSection(idx, { rows: Math.max(1, Math.min(26, Number(e.target.value) || 1)) })
                          }
                          aria-label="Rows"
                          title="Rows"
                          className="sm:col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={sec.seatsPerRow}
                          onFocus={() => setSelectedSectionIdx(idx)}
                          onChange={(e) =>
                            updateSection(idx, {
                              seatsPerRow: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                            })
                          }
                          aria-label="Seats per row"
                          title="Seats per row"
                          className="sm:col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white focus:border-indigo-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSections((prev) => prev.filter((_, i) => i !== idx));
                            setSelectedSectionIdx(0);
                          }}
                          aria-label={`Remove ${sec.name}`}
                          className="sm:col-span-1 flex justify-center rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {activeSection && (
                    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-white">
                          Seat Map Preview — {activeSection.name}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Click any seat to toggle blocked/reserved
                        </span>
                      </div>
                      <div className="space-y-1.5 overflow-x-auto pb-1">
                        {Array.from({ length: Math.min(activeSection.rows, 12) }, (_, r) => {
                          const rowLabel = getRowLabel(r);
                          return (
                            <div key={rowLabel} className="flex items-center gap-1">
                              <span className="w-5 text-[10px] font-semibold text-slate-500">
                                {rowLabel}
                              </span>
                              {Array.from(
                                { length: Math.min(activeSection.seatsPerRow, 20) },
                                (_, c) => {
                                  const seatId = `${rowLabel}${c + 1}`;
                                  const isBlocked = activeSection.blockedSeats.includes(seatId);
                                  return (
                                    <button
                                      key={seatId}
                                      type="button"
                                      onClick={() => toggleBlockedSeat(selectedSectionIdx, seatId)}
                                      title={`${seatId} (${isBlocked ? 'Blocked' : 'Available'})`}
                                      className={`h-6 min-w-6 rounded px-1 text-[10px] font-medium transition ${
                                        isBlocked
                                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                                      }`}
                                    >
                                      {c + 1}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                saveMutation.mutate();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Save Seating
            </button>
          </div>
        </>
      )}
    </div>
  );
};
