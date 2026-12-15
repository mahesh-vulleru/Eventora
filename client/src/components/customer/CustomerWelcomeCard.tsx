import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BadgeCheck,
  Check,
  Copy,
  Mail,
  Phone,
  RefreshCw,
  Share2,
  UserPen,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface CustomerProfile {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  isVerified?: boolean;
  role: string;
}

export const CustomerWelcomeCard: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetchProfile = isAuthenticated && hasToken;
  const [copied, setCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const profileUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/app/profile` : '/app/profile';

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 2500);
  };

  const handleCopyProfileLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(profileUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = profileUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      showToast('Profile link copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Unable to copy link. Please check clipboard permissions.');
    }
  };

  const handleShareProfileLink = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Eventora Profile',
          url: profileUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopyProfileLink();
  };

  const profileQuery = useQuery({
    queryKey: ['users', 'me'],
    enabled: canFetchProfile,
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<CustomerProfile>>('/users/me');
      if (!data.data) {
        throw new Error(data.message || 'Unable to load customer profile.');
      }
      return data.data;
    },
    retry: 1,
  });

  if (!canFetchProfile) {
    return (
      <section className="editorial-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B3B2B] text-lg font-bold text-white">
            {user?.name?.charAt(0)?.toUpperCase() ?? 'E'}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-[#1A1A1A] truncate">
              Welcome{user?.name ? `, ${user.name}` : ' to Eventora'}!
            </h2>
            <p className="text-xs text-[#5E5A52] truncate">
              {user?.email ?? 'Sign in with your customer account to view your profile summary.'}
            </p>
          </div>
        </div>
        <Link
          to="/app/profile"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#1B3B2B]"
        >
          <UserPen className="h-3.5 w-3.5" />
          Edit Profile
        </Link>
      </section>
    );
  }

  if (profileQuery.isPending) {
    return (
      <section className="editorial-card rounded-2xl p-6 animate-pulse">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-full bg-[#E5DEC9]/70" />
          <div className="space-y-2 flex-1">
            <div className="h-5 w-48 rounded bg-[#E5DEC9]/70" />
            <div className="h-3.5 w-64 rounded bg-[#E5DEC9]/50" />
          </div>
        </div>
      </section>
    );
  }

  if (profileQuery.isError) {
    return (
      <section className="editorial-card rounded-2xl border-rose-300 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm text-rose-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>
            {profileQuery.error instanceof Error
              ? profileQuery.error.message
              : 'Failed to load profile summary.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => profileQuery.refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#1A1A1A]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </section>
    );
  }

  const profile = profileQuery.data;
  const initials = (profile.name || 'E').charAt(0).toUpperCase();

  return (
    <section className="editorial-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        {profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt={`${profile.name} avatar`}
            className="h-14 w-14 shrink-0 rounded-full object-cover border border-[#E5DEC9]"
          />
        ) : (
          <div
            aria-label={`${profile.name} avatar`}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1B3B2B] text-xl font-bold text-white"
          >
            {initials}
          </div>
        )}

        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-[#1A1A1A] truncate">
              Welcome back, {profile.name}!
            </h2>
            {profile.isVerified && (
              <BadgeCheck className="h-4 w-4 shrink-0 text-[#1B3B2B]" aria-label="Verified account" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E5A52]">
            <span className="inline-flex items-center gap-1 truncate">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              {profile.email}
            </span>
            {profile.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                {profile.phone}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopyProfileLink}
          title="Copy profile link"
          aria-label="Copy profile link"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#1B3B2B]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy Link'}</span>
        </button>

        <button
          type="button"
          onClick={handleShareProfileLink}
          title="Share profile link"
          aria-label="Share profile link"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#1B3B2B]"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <Link
          to="/app/profile"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
        >
          <UserPen className="h-3.5 w-3.5" />
          Edit Profile
        </Link>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#E5DEC9] bg-[#1B3B2B] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </section>
  );
};
