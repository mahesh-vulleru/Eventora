import React from 'react';
import { CalendarDays, Plus, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';
import { StatCard } from '@/components/shared/StatCard';
import { TotalEventsCard } from '@/components/organizer/TotalEventsCard';
import { PublishedEventsCard } from '@/components/organizer/PublishedEventsCard';
import { DraftEventsCard } from '@/components/organizer/DraftEventsCard';
import { PendingApprovalEventsCard } from '@/components/organizer/PendingApprovalEventsCard';
import { TotalTicketsSoldCard } from '@/components/organizer/TotalTicketsSoldCard';
import { TotalAttendeesCard } from '@/components/organizer/TotalAttendeesCard';
import { TotalRevenueCard } from '@/components/organizer/TotalRevenueCard';
import { RevenueChartCard } from '@/components/organizer/RevenueChartCard';
import { TicketSalesChartCard } from '@/components/organizer/TicketSalesChartCard';
import { EventPerformanceCard } from '@/components/organizer/EventPerformanceCard';
import { UpcomingEventsCard } from '@/components/organizer/UpcomingEventsCard';
import { RecentRegistrationsCard } from '@/components/organizer/RecentRegistrationsCard';
import { CheckInsTodayCard } from '@/components/organizer/CheckInsTodayCard';
import { useAuth } from '@/contexts/AuthContext';

export const OrganizerOverviewPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetchOrganizerStats = isAuthenticated && hasToken && user?.role === 'organizer';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Organizer Overview</h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor your published events, ticket inventory, and live check-in activity.
          </p>
        </div>
        <Link
          to="/organizer/events"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C9A45C] to-[#9B7835] px-4 py-2.5 text-sm font-semibold text-[#101010] shadow-lg shadow-[#C9A45C]/20 hover:opacity-95"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Event
        </Link>
      </div>

      {!canFetchOrganizerStats && (
        <div className="glass-card rounded-2xl border border-[#C9A45C]/30 p-4 text-xs text-[#C9A45C]">
          Preview mode active — sign in with a registered organizer account to load live statistics from{' '}
          <code className="font-mono">/api/v1/organizer/my/stats</code>.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-8">
        {canFetchOrganizerStats ? (
          <>
            <TotalEventsCard />
            <PublishedEventsCard />
            <DraftEventsCard />
            <PendingApprovalEventsCard />
            <TotalTicketsSoldCard />
            <TotalAttendeesCard />
            <TotalRevenueCard />
            <CheckInsTodayCard />
            <UpcomingEventsCard />
            <RecentRegistrationsCard />
          </>
        ) : (
          <>
            <StatCard label="Total Events" value="—" hint="Sign in as organizer" icon={CalendarDays} />
            <StatCard label="Published" value="—" hint="Sign in as organizer" icon={CalendarDays} />
            <StatCard label="Drafts" value="—" hint="Sign in as organizer" icon={CalendarDays} />
            <StatCard label="Pending" value="—" hint="Sign in as organizer" icon={CalendarDays} />
            <StatCard label="Tickets Sold" value="—" hint="Sign in as organizer" icon={QrCode} />
            <StatCard label="Attendees" value="—" hint="Sign in as organizer" icon={QrCode} />
            <StatCard label="Gross Revenue" value="—" hint="Sign in as organizer" icon={QrCode} />
            <StatCard label="Check-Ins Today" value="—" hint="Sign in as organizer" icon={QrCode} />
          </>
        )}
        <StatCard label="Active Events" value="—" hint="Connects to /api/v1/organizer/events" icon={CalendarDays} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RevenueChartCard />
        <TicketSalesChartCard />
        <EventPerformanceCard />
        <IntegrationReadyCard
          title="Event Performance & Sales"
          description="Real-time ticket tier velocity and revenue breakdown powered by Recharts."
          endpoint="GET /api/v1/organizer/analytics/summary"
          owner="Member 2 (Organizer)"
        />
        <IntegrationReadyCard
          title="Live QR Check-In Feed"
          description="Socket.IO powered gate scanner feed for attendee check-ins."
          endpoint="WS /organizer/checkin & POST /api/v1/checkin/scan"
          owner="Member 2 (Organizer)"
        />
      </div>
    </div>
  );
};
