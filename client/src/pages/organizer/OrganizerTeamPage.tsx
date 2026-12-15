import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface TeamMemberRecord {
  _id: string;
  role: 'owner' | 'manager' | 'checkin_staff';
  status: 'active' | 'invited' | 'revoked';
  createdAt: string;
  user: { _id: string; name: string; email: string } | null;
}

interface TeamPayload {
  currentRole: 'owner' | 'manager' | 'checkin_staff';
  owner: { _id: string; name: string; email: string } | null;
  members: TeamMemberRecord[];
}

export const OrganizerTeamPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'manager' | 'checkin_staff'>('checkin_staff');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const canFetch =
    isAuthenticated && Boolean(localStorage.getItem('eventora_token')) && user?.role === 'organizer';

  const teamQuery = useQuery({
    queryKey: ['organizer-team', user?.id],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<TeamPayload>>('/organizer/team');
      if (!data.data) throw new Error(data.message || 'Team members unavailable.');
      return data.data;
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const trimmed = email.trim();
      if (!trimmed) throw new Error('Enter a valid team member email.');
      const { data } = await apiClient.post<ApiResponse<TeamMemberRecord>>('/organizer/team/invite', {
        email: trimmed,
        role,
      });
      return data;
    },
    onSuccess: async () => {
      setEmail('');
      setFeedback({ type: 'success', message: 'Team member added and notified.' });
      await queryClient.invalidateQueries({ queryKey: ['organizer-team'] });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: async ({
      memberId,
      patch,
    }: {
      memberId: string;
      patch: { role?: 'manager' | 'checkin_staff'; status?: 'active' | 'revoked' };
    }) => {
      await apiClient.patch(`/organizer/team/${encodeURIComponent(memberId)}`, patch);
    },
    onSuccess: async () => {
      setFeedback({ type: 'success', message: 'Team permissions updated.' });
      await queryClient.invalidateQueries({ queryKey: ['organizer-team'] });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const canManageTeam =
    teamQuery.data?.currentRole === 'owner' || teamQuery.data?.currentRole === 'manager';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Team Members &amp; Permissions</h1>
        <p className="mt-1 text-sm text-slate-400">
          Invite staff and manage role permissions with strict organization ownership checks.
        </p>
      </div>

      {!canFetch ? (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-5 text-sm text-[#C9A45C]">
          Sign in with an organizer account to manage team members.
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
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {canManageTeam && (
            <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-semibold text-white">
                <UserPlus className="h-4 w-4 text-indigo-300" aria-hidden="true" />
                <h2>Invite Team Member</h2>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFeedback(null);
                  inviteMutation.mutate();
                }}
                className="grid gap-3 sm:grid-cols-12"
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Staff member registered email"
                  aria-label="Team member email"
                  className="sm:col-span-6 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder:text-slate-400"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'manager' | 'checkin_staff')}
                  aria-label="Team member role"
                  className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-white"
                >
                  <option value="checkin_staff">Check-In Staff</option>
                  <option value="manager">Manager</option>
                </select>
                <button
                  type="submit"
                  disabled={inviteMutation.isPending}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                >
                  {inviteMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  Add Member
                </button>
              </form>
            </section>
          )}

          <section className="glass-card rounded-2xl border border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-white">
              <Users className="h-4 w-4 text-indigo-300" aria-hidden="true" />
              <h2>Organization Roster</h2>
            </div>

            {teamQuery.isPending ? (
              <div className="h-24 animate-pulse rounded-xl bg-slate-900/50" />
            ) : teamQuery.isError ? (
              <button
                type="button"
                onClick={() => void teamQuery.refetch()}
                className="inline-flex items-center gap-1.5 text-xs text-rose-300"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {teamQuery.error.message} — Retry
              </button>
            ) : (
              <div className="space-y-3">
                {teamQuery.data.owner && (
                  <div className="flex items-center justify-between rounded-xl border border-[#C9A45C]/30 bg-[#C9A45C]/5 px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-white">{teamQuery.data.owner.name}</p>
                      <p className="text-slate-400">{teamQuery.data.owner.email}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#C9A45C]/20 px-2.5 py-1 font-semibold text-[#C9A45C]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Owner
                    </span>
                  </div>
                )}

                {teamQuery.data.members.map((m) => (
                  <div
                    key={m._id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">
                          {m.user?.name ?? 'Team Member'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 capitalize ${
                            m.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                      <p className="text-slate-400">{m.user?.email ?? '—'}</p>
                    </div>

                    {canManageTeam && m.role !== 'owner' && (
                      <div className="flex items-center gap-2">
                        <select
                          value={m.role}
                          disabled={updateMemberMutation.isPending}
                          onChange={(e) =>
                            updateMemberMutation.mutate({
                              memberId: m._id,
                              patch: { role: e.target.value as 'manager' | 'checkin_staff' },
                            })
                          }
                          aria-label={`Role for ${m.user?.name ?? 'member'}`}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white"
                        >
                          <option value="checkin_staff">Check-In Staff</option>
                          <option value="manager">Manager</option>
                        </select>
                        <button
                          type="button"
                          disabled={updateMemberMutation.isPending}
                          onClick={() =>
                            updateMemberMutation.mutate({
                              memberId: m._id,
                              patch: { status: m.status === 'active' ? 'revoked' : 'active' },
                            })
                          }
                          className="rounded-lg border border-slate-700 px-2.5 py-1 font-medium text-slate-200 hover:border-rose-400"
                        >
                          {m.status === 'active' ? 'Revoke' : 'Restore'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
