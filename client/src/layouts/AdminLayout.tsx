import React from 'react';
import {
  Building2,
  CalendarRange,
  CreditCard,
  FileBarChart2,
  LayoutDashboard,
  Settings,
  TicketCheck,
  Users,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/shared/DashboardShell';

const adminNav: NavItem[] = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Organizers', to: '/admin/organizers', icon: Building2 },
  { label: 'Events', to: '/admin/events', icon: CalendarRange },
  { label: 'Bookings', to: '/admin/bookings', icon: TicketCheck },
  { label: 'Transactions', to: '/admin/transactions', icon: CreditCard },
  { label: 'Reports', to: '/admin/reports', icon: FileBarChart2 },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

export const AdminLayout: React.FC = () => {
  return (
    <DashboardShell
      roleLabel="Administrator Dashboard"
      navItems={adminNav}
      profileSubtitle="Platform governance, payouts, moderation & system health"
      variant="admin"
    />
  );
};

