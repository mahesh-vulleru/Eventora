import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BadgeCheck,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Save,
  User,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface UserProfileData {
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  isVerified?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const formatDate = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
};

export const CustomerProfilePage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetch = isAuthenticated && hasToken;
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['users', 'me'],
    enabled: canFetch,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<UserProfileData>>('/users/me');
      if (!data.data) throw new Error(data.message || 'Profile not found');
      return data.data;
    },
  });

  const profile = profileQuery.data;

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [avatarDraft, setAvatarDraft] = useState<string | null>(null);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const name = nameDraft ?? profile?.name ?? '';
  const phone = phoneDraft ?? profile?.phone ?? '';
  const avatarUrl = avatarDraft ?? profile?.avatarUrl ?? '';
  const isDirty = nameDraft !== null || phoneDraft !== null || avatarDraft !== null;

  const updateProfileMutation = useMutation({
    mutationFn: async (payload: { name?: string; phone?: string; avatarUrl?: string }) => {
      const { data } = await apiClient.patch<ApiResponse<UserProfileData>>('/users/me', payload);
      return data.data;
    },
    onSuccess: () => {
      setNameDraft(null);
      setPhoneDraft(null);
      setAvatarDraft(null);
      setProfileMsg({ type: 'ok', text: 'Profile updated successfully.' });
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
    onError: (err) => {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update profile.',
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (payload: { currentPassword: string; newPassword: string }) => {
      await apiClient.post('/users/change-password', payload);
    },
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg({ type: 'ok', text: 'Password updated successfully.' });
    },
    onError: (err) => {
      setPwMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update password.',
      });
    },
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (name.trim().length < 2) {
      setProfileMsg({ type: 'err', text: 'Name must be at least 2 characters.' });
      return;
    }
    updateProfileMutation.mutate({
      name: name.trim(),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(avatarUrl.trim() ? { avatarUrl: avatarUrl.trim() } : {}),
    });
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword.length < 8) {
      setPwMsg({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    changePasswordMutation.mutate({ currentPassword, newPassword });
  };

  if (!canFetch) {
    return (
      <div className="editorial-card rounded-2xl p-8 text-center space-y-3">
        <h1 className="text-2xl font-bold text-[#1A1A1A]">Profile Settings</h1>
        <p className="text-sm text-[#5E5A52]">
          Sign in with your customer account to manage your profile settings.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  if (profileQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="editorial-card animate-pulse rounded-2xl p-6 space-y-4">
          <div className="h-6 w-48 rounded bg-[#E5DEC9]/70" />
          <div className="h-10 w-full rounded bg-[#E5DEC9]/50" />
          <div className="h-10 w-full rounded bg-[#E5DEC9]/50" />
        </div>
      </div>
    );
  }

  if (profileQuery.isError) {
    return (
      <div className="editorial-card rounded-2xl border-rose-300 p-6 text-center space-y-3">
        <AlertCircle className="mx-auto h-7 w-7 text-rose-600" />
        <p className="text-sm text-rose-700">
          {profileQuery.error instanceof Error
            ? profileQuery.error.message
            : 'Failed to load profile.'}
        </p>
        <button
          type="button"
          onClick={() => profileQuery.refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1A1A1A]">Profile Settings</h1>
        <p className="mt-1 text-sm text-[#5E5A52]">
          Manage your personal details, security, and account information.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Personal Information & Avatar */}
        <form onSubmit={handleSaveProfile} className="editorial-card rounded-2xl p-6 lg:col-span-2 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1A1A1A] flex items-center gap-2">
              <User className="h-4 w-4 text-[#1B3B2B]" />
              Personal Information
            </h2>
            {isDirty && (
              <span className="text-xs font-semibold text-[#C26D4A]">Unsaved changes</span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#1A1A1A]">
              Full Name
              <input
                type="text"
                value={name}
                onChange={(e) => setNameDraft(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1B3B2B]"
              />
            </label>

            <label className="block text-xs font-semibold text-[#1A1A1A]">
              Email Address
              <input
                type="email"
                value={profile?.email ?? ''}
                disabled
                className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE]/60 px-3.5 py-2.5 text-sm text-[#5E5A52]"
              />
            </label>

            <label className="block text-xs font-semibold text-[#1A1A1A]">
              Phone Number
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhoneDraft(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1B3B2B]"
              />
            </label>

            <label className="block text-xs font-semibold text-[#1A1A1A]">
              Avatar Image URL
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarDraft(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2.5 text-sm text-[#1A1A1A] outline-none focus:border-[#1B3B2B]"
              />
            </label>
          </div>

          {profileMsg && (
            <p className={`text-xs font-medium ${profileMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'}`}>
              {profileMsg.text}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!isDirty || updateProfileMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
            {isDirty && (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(null);
                  setPhoneDraft(null);
                  setAvatarDraft(null);
                  setProfileMsg(null);
                }}
                className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2.5 text-xs font-semibold text-[#1A1A1A]"
              >
                Discard Changes
              </button>
            )}
          </div>
        </form>

        {/* Account & Verification Status */}
        <section className="editorial-card rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1A1A1A] flex items-center gap-2">
            <BadgeCheck className="h-4 w-4 text-[#1B3B2B]" />
            Account Status
          </h2>
          <div className="space-y-2.5 text-xs text-[#5E5A52]">
            <p>
              Email Verification:{' '}
              <strong className={profile?.isVerified ? 'text-emerald-700' : 'text-amber-700'}>
                {profile?.isVerified ? 'Verified' : 'Not Verified'}
              </strong>
            </p>
            <p>
              Account Created: <strong className="text-[#1A1A1A]">{formatDate(profile?.createdAt)}</strong>
            </p>
            <p>
              Last Updated: <strong className="text-[#1A1A1A]">{formatDate(profile?.updatedAt)}</strong>
            </p>
          </div>
        </section>
      </div>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="editorial-card rounded-2xl p-6 space-y-4 max-w-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1A1A1A] flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#1B3B2B]" />
            Security & Password
          </h2>
          <button
            type="button"
            onClick={() => setShowPasswords((s) => !s)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B3B2B]"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPasswords ? 'Hide' : 'Show'}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-xs font-semibold text-[#1A1A1A]">
            Current Password
            <input
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A] outline-none"
            />
          </label>
          <label className="block text-xs font-semibold text-[#1A1A1A]">
            New Password
            <input
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A] outline-none"
            />
          </label>
          <label className="block text-xs font-semibold text-[#1A1A1A]">
            Confirm Password
            <input
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              className="mt-1.5 w-full rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-sm text-[#1A1A1A] outline-none"
            />
          </label>
        </div>

        {pwMsg && (
          <p className={`text-xs font-medium ${pwMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'}`}>
            {pwMsg.text}
          </p>
        )}

        <button
          type="submit"
          disabled={changePasswordMutation.isPending}
          className="rounded-xl bg-[#1B3B2B] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
};
