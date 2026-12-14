import React from 'react';
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  ClipboardList,
  CreditCard,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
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

      <div className="grid gap-6 lg:grid-cols-2">
        <IntegrationReadyCard
          title="Organizer Verification Queue"
          description="Approve or reject organizer KYC submissions and payout accounts."
          endpoint="GET /api/v1/admin/organizers?status=pending"
          owner="Member 3 (Admin)"
        />
        <IntegrationReadyCard
          title="Platform Audit & Health Logs"
          description="Inspect system-wide audit trails, refunds, and API health metrics."
          endpoint="GET /api/v1/admin/audit-logs"
          owner="Member 3 (Admin)"
        />
      </div>
    </div>
  );
};

