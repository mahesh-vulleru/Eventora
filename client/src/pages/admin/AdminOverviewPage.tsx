import React from 'react';
import { motion } from 'framer-motion';
import { Building2, CalendarDays, CreditCard, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatCard } from '@/components/shared/StatCard';

export const AdminOverviewPage: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-8"
    >
      <div>
        <h1 className="text-3xl font-bold text-[#1A1A1A]">Platform Overview</h1>
        <p className="mt-1 text-sm text-[#5E5A52]">
          Monitor, moderate, and keep Eventora running seamlessly.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Users" value="—" hint="Connects to /api/v1/admin/dashboard" icon={Users} />
        <StatCard label="Total Events" value="—" hint="Connects to /api/v1/admin/events" icon={CalendarDays} />
        <StatCard label="Total Bookings" value="—" hint="Connects to /api/v1/admin/bookings" icon={Building2} />
        <StatCard label="Platform Revenue" value="—" hint="Connects to /api/v1/admin/reports" icon={CreditCard} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="editorial-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#1A1A1A]">Platform Health</h2>
            <ShieldCheck className="h-5 w-5 text-[#1B3B2B]" />
          </div>
          <div className="space-y-3">
            {['API Services', 'Payments', 'Event Services'].map((service) => (
              <div
                key={service}
                className="flex items-center justify-between rounded-xl border border-[#E5DEC9] bg-[#FAF6EE] px-4 py-3 text-sm"
              >
                <span className="font-medium text-[#1A1A1A]">{service}</span>
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Operational
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="editorial-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#1A1A1A]">Pending Approvals</h2>
            <Link to="/admin/organizers" className="text-xs font-semibold text-[#13293D] hover:underline">
              Review All →
            </Link>
          </div>
          <p className="text-sm text-[#5E5A52]">
            Connect <code className="font-mono text-xs">/api/v1/admin/organizers</code> and{' '}
            <code className="font-mono text-xs">/api/v1/admin/events</code> to moderate pending submissions.
          </p>
        </section>
      </div>
    </motion.div>
  );
};
