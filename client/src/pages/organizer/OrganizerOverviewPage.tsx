import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, IndianRupee, QrCode, RefreshCw, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DraftEventsCard } from '@/components/organizer/DraftEventsCard';
import { PendingApprovalEventsCard } from '@/components/organizer/PendingApprovalEventsCard';
import { PublishedEventsCard } from '@/components/organizer/PublishedEventsCard';
import { TotalAttendeesCard } from '@/components/organizer/TotalAttendeesCard';
import { TotalEventsCard } from '@/components/organizer/TotalEventsCard';
import { TotalRevenueCard } from '@/components/organizer/TotalRevenueCard';
import { TotalTicketsSoldCard } from '@/components/organizer/TotalTicketsSoldCard';
import { StatCard } from '@/components/shared/StatCard';
import { EVENT_IMAGES } from '@/config/eventImages';
import { useAuth } from '@/contexts/AuthContext';

const REVENUE_TREND = [
  { period: 'W1', revenue: 0 },
  { period: 'W2', revenue: 0 },
  { period: 'W3', revenue: 0 },
  { period: 'W4', revenue: 0 },
];

export const OrganizerOverviewPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const hasToken = Boolean(localStorage.getItem('eventora_token'));
  const canFetchOrganizerStats = isAuthenticated && hasToken && user?.role === 'organizer';
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [refreshKey, setRefreshKey] = useState(0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      <section className="editorial-card overflow-hidden rounded-3xl">
        <div className="grid items-center md:grid-cols-12">
          <div className="p-6 sm:p-8 md:col-span-7 space-y-3">
            <h1 className="text-3xl font-bold text-[#1A1A1A]">
              {greeting}{user?.name ? `, ${user.name}` : ', Organizer'}!
            </h1>
            <p className="text-sm text-[#5E5A52]">
              Plan, manage, and grow your events with Eventora.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link to="/organizer/events" className="rounded-xl bg-[#1B3B2B] px-3.5 py-2 text-xs font-semibold text-white">
                Manage Events
              </Link>
              <Link to="/organizer/bookings" className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#1A1A1A]">
                Bookings
              </Link>
              <Link to="/organizer/attendees" className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#1A1A1A]">
                Attendees
              </Link>
              <Link to="/organizer/analytics" className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#1A1A1A]">
                Analytics
              </Link>
              <Link to="/organizer/check-in" className="rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-3.5 py-2 text-xs font-semibold text-[#1A1A1A]">
                QR Check-In
              </Link>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as '7d' | '30d' | '90d')}
                aria-label="Date range"
                className="rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A]"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
              </select>
              <button
                type="button"
                onClick={() => setRefreshKey((k) => k + 1)}
                aria-label="Refresh dashboard"
                className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
            {!canFetchOrganizerStats && (
              <p className="pt-1 text-xs font-medium text-[#C26D4A]">
                Preview mode — sign in with a registered organizer account for live stats.
              </p>
            )}
          </div>
          <div className="relative h-40 md:col-span-5 md:h-48 overflow-hidden">
            <img
              src={EVENT_IMAGES.organizerBanner}
              alt="Outdoor event tent and gathering"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      <div key={refreshKey} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canFetchOrganizerStats ? (
          <>
            <TotalEventsCard />
            <PublishedEventsCard />
            <DraftEventsCard />
            <PendingApprovalEventsCard />
            <TotalTicketsSoldCard />
            <TotalAttendeesCard />
            <TotalRevenueCard />
          </>
        ) : (
          <>
            <StatCard label="Total Events" value="—" hint="Connects to /organizer/my/stats" icon={CalendarDays} />
            <StatCard label="Total Attendees" value="—" hint="Connects to /organizer/my/stats" icon={QrCode} />
            <StatCard label="Total Revenue" value="—" hint="Connects to /organizer/my/stats" icon={IndianRupee} />
            <StatCard label="Growth" value="—" hint="Connects to /organizer/analytics" icon={TrendingUp} />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="editorial-card rounded-2xl p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#1A1A1A]">Revenue Overview</h2>
              <p className="text-xs text-[#5E5A52]">Connects to /api/v1/organizer/analytics</p>
            </div>
            <Link to="/organizer/analytics" className="text-xs font-semibold text-[#1B3B2B] hover:underline">
              Full Analytics →
            </Link>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE_TREND}>
                <XAxis dataKey="period" stroke="#5E5A52" fontSize={12} />
                <YAxis stroke="#5E5A52" fontSize={12} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#C26D4A"
                  fill="#C26D4A"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="editorial-card rounded-2xl p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#1A1A1A]">Event Schedule</h2>
            <Link to="/organizer/events" className="text-xs font-semibold text-[#1B3B2B] hover:underline">
              View Calendar →
            </Link>
          </div>
          <div className="space-y-3 text-sm text-[#5E5A52]">
            <p>Your upcoming published events will appear here once created.</p>
            <Link
              to="/organizer/events"
              className="inline-flex items-center rounded-xl bg-[#1B3B2B] px-4 py-2 text-xs font-semibold text-white"
            >
              Manage Events
            </Link>
          </div>
        </section>
      </div>
    </motion.div>
  );
};
