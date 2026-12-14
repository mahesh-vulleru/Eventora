import React from 'react';
import {
  BadgeCheck,
  Activity,
  Building2,
  CalendarDays,
  ClipboardList,
  CreditCard,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';
import { StatCard } from '@/components/shared/StatCard';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface AdminDashboardCounts {
  count: number;
  organizerCount: number;
  eventCount: number;
  bookingCount: number;
  publishedEventCount: number;
  activeCustomerCount: number;
}

interface PlatformActivity {
  id: string;
  description: string;
  type: string;
  timestamp: string;
}

interface MonthlyRegistration {
  month: string;
  label: string;
  registrations: number;
}

export const AdminOverviewPage: React.FC = () => {
  const adminCountsQuery = useQuery({
    queryKey: ['admin', 'overview-counts'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<AdminDashboardCounts>>(
        '/admin/stats/registered-users'
      );
      if (
        typeof data.data?.count !== 'number' ||
        typeof data.data.organizerCount !== 'number' ||
        typeof data.data.eventCount !== 'number' ||
        typeof data.data.bookingCount !== 'number' ||
        typeof data.data.publishedEventCount !== 'number' ||
        typeof data.data.activeCustomerCount !== 'number'
      ) {
        throw new Error(data.message || 'Admin dashboard counts were not returned.');
      }
      return data.data;
    },
  });

  const activitiesQuery = useQuery({
    queryKey: ['admin', 'recent-platform-activities'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<PlatformActivity[]>>(
        '/admin/activities/recent'
      );
      if (!Array.isArray(data.data)) {
        throw new Error(data.message || 'Recent activities were not returned.');
      }
      return data.data;
    },
  });

  const registrationsQuery = useQuery({
    queryKey: ['admin', 'monthly-customer-registrations'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<{ months: MonthlyRegistration[] }>>(
        '/admin/analytics/user-registrations'
      );
      if (!Array.isArray(data.data?.months)) {
        throw new Error(data.message || 'Registration analytics were not returned.');
      }
      return data.data.months;
    },
  });

  const registeredUsersValue = adminCountsQuery.isPending
    ? 'Loading…'
    : adminCountsQuery.isError
      ? 'Unavailable'
      : String(adminCountsQuery.data.count);
  const organizerCountValue = adminCountsQuery.isPending
    ? 'Loading…'
    : adminCountsQuery.isError
      ? 'Unavailable'
      : String(adminCountsQuery.data.organizerCount);
  const eventCountValue = adminCountsQuery.isPending
    ? 'Loading…'
    : adminCountsQuery.isError
      ? 'Unavailable'
      : String(adminCountsQuery.data.eventCount);
  const bookingCountValue = adminCountsQuery.isPending
    ? 'Loading…'
    : adminCountsQuery.isError
      ? 'Unavailable'
      : String(adminCountsQuery.data.bookingCount);
  const publishedEventCountValue = adminCountsQuery.isPending
    ? 'Loading…'
    : adminCountsQuery.isError
      ? 'Unavailable'
      : String(adminCountsQuery.data.publishedEventCount);
  const activeUsersValue = adminCountsQuery.isPending
    ? 'Loading…'
    : adminCountsQuery.isError
      ? 'Unavailable'
      : String(adminCountsQuery.data.activeCustomerCount);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Administrator Overview</h1>
        <p className="mt-1 text-sm text-slate-400">
          Platform-wide governance, organizer verifications, and transaction monitoring.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Registered Users"
          value={registeredUsersValue}
          hint={adminCountsQuery.isError ? 'Unable to load customer count' : 'Customer accounts only'}
          icon={Users}
        />
        <StatCard
          label="Total Organizers"
          value={organizerCountValue}
          hint={adminCountsQuery.isError ? 'Unable to load organizer count' : 'Organizer accounts only'}
          icon={Building2}
        />
        <StatCard
          label="Total Events"
          value={eventCountValue}
          hint={adminCountsQuery.isError ? 'Unable to load event count' : 'All event records'}
          icon={CalendarDays}
        />
        <StatCard
          label="Total Bookings"
          value={bookingCountValue}
          hint={adminCountsQuery.isError ? 'Unable to load booking count' : 'All booking records'}
          icon={ClipboardList}
        />
        <StatCard
          label="Published Events"
          value={publishedEventCountValue}
          hint={adminCountsQuery.isError ? 'Unable to load published event count' : 'Published status only'}
          icon={BadgeCheck}
        />
        <StatCard
          label="Active Users"
          value={activeUsersValue}
          hint={adminCountsQuery.isError ? 'Unable to load active user count' : 'Active customer accounts'}
          icon={UserCheck}
        />
        <StatCard label="Platform Volume" value="—" hint="Connects to /api/v1/admin/transactions" icon={CreditCard} />
        <StatCard label="Pending Reviews" value="—" hint="Connects to /api/v1/admin/reports" icon={ShieldAlert} />
      </div>

      <section className="glass-card rounded-2xl p-5 sm:p-6" aria-labelledby="registration-analytics-title">
        <div>
          <h2 id="registration-analytics-title" className="text-base font-semibold text-white">
            User Registration Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-400">Customer registrations by month · latest 6 months</p>
        </div>

        {registrationsQuery.isPending ? (
          <div className="mt-5 h-72 animate-pulse rounded-xl bg-slate-800/60" role="status" aria-label="Loading registration analytics" />
        ) : registrationsQuery.isError ? (
          <p className="mt-5 rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-rose-300" role="alert">
            {registrationsQuery.error.message || 'Unable to load registration analytics.'}
          </p>
        ) : registrationsQuery.data.every((month) => month.registrations === 0) ? (
          <p className="mt-5 flex h-72 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/30 text-sm text-slate-400">
            No customer registrations in the latest six months.
          </p>
        ) : (
          <div className="mt-5 h-72 w-full" role="img" aria-label="Customer registrations by month for the latest six months">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={registrationsQuery.data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 12 }}
                  labelStyle={{ color: '#e2e8f0' }}
                  formatter={(value) => [value, 'Registrations']}
                />
                <Bar dataKey="registrations" name="Registrations" fill="#818cf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <IntegrationReadyCard
          title="Organizer Verification Queue"
          description="Approve or reject organizer KYC submissions and payout accounts."
          endpoint="GET /api/v1/admin/organizers?status=pending"
          owner="Member 3 (Admin)"
        />
        <section className="glass-card rounded-2xl p-6" aria-labelledby="recent-activities-title">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
              <Activity className="h-4 w-4" />
            </div>
            <h2 id="recent-activities-title" className="text-base font-semibold text-white">
              Recent Platform Activities
            </h2>
          </div>

          {activitiesQuery.isPending ? (
            <p className="mt-4 text-sm text-slate-400" role="status">Loading recent activities…</p>
          ) : activitiesQuery.isError ? (
            <p className="mt-4 text-sm text-rose-300" role="alert">
              {activitiesQuery.error.message || 'Unable to load recent activities.'}
            </p>
          ) : activitiesQuery.data.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No recent platform activities.</p>
          ) : (
            <ol className="mt-4 divide-y divide-slate-800">
              {activitiesQuery.data.map((activity) => (
                <li key={activity.id} className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-slate-200">{activity.description}</p>
                    <p className="mt-1 text-xs capitalize text-indigo-300">{activity.type}</p>
                  </div>
                  <time className="shrink-0 text-xs text-slate-500" dateTime={activity.timestamp}>
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(activity.timestamp))}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
};

