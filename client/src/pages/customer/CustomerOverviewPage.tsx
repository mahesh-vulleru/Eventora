import React, { useMemo } from 'react';
import { CalendarCheck, Heart, Ticket, Wallet, Sunrise, Sun, Moon, Sparkles } from 'lucide-react';
import { IntegrationReadyCard } from '@/components/shared/IntegrationReadyCard';
import { StatCard } from '@/components/shared/StatCard';
import { useAuth } from '@/contexts/AuthContext';
import { UpcomingEventsSection } from '@/components/customer/UpcomingEventsSection';

const getTimeGreeting = (): { greeting: string; icon: React.ElementType } => {
  const hour = new Date().getHours();
  if (hour < 12) return { greeting: 'Good Morning', icon: Sunrise };
  if (hour < 17) return { greeting: 'Good Afternoon', icon: Sun };
  return { greeting: 'Good Evening', icon: Moon };
};

const getFirstName = (fullName?: string): string => {
  if (!fullName?.trim()) return 'there';
  return fullName.trim().split(/\s+/)[0];
};

export const CustomerOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const firstName = useMemo(() => getFirstName(user?.name), [user?.name]);
  const { greeting, icon: GreetingIcon } = useMemo(() => getTimeGreeting(), []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/60 to-slate-900/40 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500">
              <GreetingIcon className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg font-semibold text-white">
                {greeting}, {firstName}
              </p>
              <p className="text-sm text-slate-400">
                Discover your next unforgettable experience — browse live events, secure your tickets instantly, and manage everything in one place.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Sparkles className="h-4 w-4 text-purple-400" aria-hidden="true" />
            <span>New events added daily</span>
          </div>
        </div>
      </section>

      <div>
        <h1 className="text-2xl font-bold text-white">Customer Overview</h1>
        <p className="mt-1 text-sm text-slate-400">
          Your upcoming events, active QR tickets, and saved favorites.
        </p>
      </div>

      <UpcomingEventsSection />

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

