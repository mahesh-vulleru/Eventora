import React from 'react';
import { CalendarCheck, Heart, Ticket, Wallet } from 'lucide-react';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';
import { StatCard } from '@/components/shared/StatCard';

export const CustomerOverviewPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Customer Overview</h1>
        <p className="mt-1 text-sm text-slate-400">
          Your upcoming events, active QR tickets, and saved favorites.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Upcoming Bookings" value="—" hint="Connects to /api/v1/bookings" icon={CalendarCheck} />
        <StatCard label="Active QR Tickets" value="—" hint="Connects to /api/v1/tickets" icon={Ticket} />
        <StatCard label="Saved Events" value="—" hint="Connects to /api/v1/favorites" icon={Heart} />
        <StatCard label="Total Spent" value="—" hint="Connects to /api/v1/payments" icon={Wallet} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <IntegrationReadyCard
          title="My Upcoming Tickets"
          description="Displays QR passes, venue details, and instant calendar export once connected."
          endpoint="GET /api/v1/tickets/my"
          owner="Member 1 (Customer)"
        />
        <IntegrationReadyCard
          title="Recent Bookings & Receipts"
          description="Shows booking references, payment status, and downloadable invoices."
          endpoint="GET /api/v1/bookings/my"
          owner="Member 1 (Customer)"
        />
      </div>
    </div>
  );
};

