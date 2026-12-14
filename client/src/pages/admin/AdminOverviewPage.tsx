import React from 'react';
import { Building2, CreditCard, ShieldAlert, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';
import { StatCard } from '@/components/shared/StatCard';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

interface RegisteredUserCount {
  count: number;
  organizerCount: number;
}

export const AdminOverviewPage: React.FC = () => {
  const registeredUsersQuery = useQuery({
    queryKey: ['admin', 'registered-user-count'],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiResponse<RegisteredUserCount>>(
        '/admin/stats/registered-users'
      );
      if (
        typeof data.data?.count !== 'number' ||
        typeof data.data.organizerCount !== 'number'
      ) {
        throw new Error(data.message || 'Registered account counts were not returned.');
      }
      return data.data;
    },
  });

  const registeredUsersValue = registeredUsersQuery.isPending
    ? 'Loading…'
    : registeredUsersQuery.isError
      ? 'Unavailable'
      : String(registeredUsersQuery.data.count);
  const organizerCountValue = registeredUsersQuery.isPending
    ? 'Loading…'
    : registeredUsersQuery.isError
      ? 'Unavailable'
      : String(registeredUsersQuery.data.organizerCount);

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
          hint={registeredUsersQuery.isError ? 'Unable to load customer count' : 'Customer accounts only'}
          icon={Users}
        />
        <StatCard
          label="Total Organizers"
          value={organizerCountValue}
          hint={registeredUsersQuery.isError ? 'Unable to load organizer count' : 'Organizer accounts only'}
          icon={Building2}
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

