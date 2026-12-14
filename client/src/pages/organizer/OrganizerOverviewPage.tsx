import React from 'react';
import { CalendarDays, IndianRupee, QrCode } from 'lucide-react';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';
import { StatCard } from '@/components/shared/StatCard';
import { TotalEventsCard } from '@/components/organizer/TotalEventsCard';
import { PublishedEventsCard } from '@/components/organizer/PublishedEventsCard';
import { DraftEventsCard } from '@/components/organizer/DraftEventsCard';
import { PendingApprovalEventsCard } from '@/components/organizer/PendingApprovalEventsCard';
import { TotalTicketsSoldCard } from '@/components/organizer/TotalTicketsSoldCard';
import { TotalAttendeesCard } from '@/components/organizer/TotalAttendeesCard';

export const OrganizerOverviewPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Organizer Overview</h1>
        <p className="mt-1 text-sm text-slate-400">
          Monitor your published events, ticket inventory, and live check-in activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-7">
        <TotalEventsCard />
        <PublishedEventsCard />
        <DraftEventsCard />
        <PendingApprovalEventsCard />
        <TotalTicketsSoldCard />
        <TotalAttendeesCard />
        <StatCard label="Active Events" value="—" hint="Connects to /api/v1/organizer/events" icon={CalendarDays} />
        <StatCard label="Gross Revenue" value="—" hint="Connects to /api/v1/organizer/analytics" icon={IndianRupee} />
        <StatCard label="Check-Ins Today" value="—" hint="Connects to /api/v1/checkin/stats" icon={QrCode} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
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

