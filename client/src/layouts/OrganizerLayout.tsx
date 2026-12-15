import React from 'react';
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  QrCode,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/shared/DashboardShell';

const organizerNav: NavItem[] = [
  { label: 'Overview', to: '/organizer', icon: LayoutDashboard, end: true },
  { label: 'Events', to: '/organizer/events', icon: CalendarDays },
  { label: 'Bookings', to: '/organizer/bookings', icon: ClipboardList },
  { label: 'Attendees', to: '/organizer/attendees', icon: Users },
  { label: 'Analytics', to: '/organizer/analytics', icon: BarChart3 },
  { label: 'QR Check-In', to: '/organizer/check-in', icon: QrCode },
  { label: 'Finance', to: '/organizer/finance', icon: Wallet },
  { label: 'Team', to: '/organizer/team', icon: UserCog },
];

export const OrganizerLayout: React.FC = () => {
  return (
    <DashboardShell
      roleLabel="Organizer Dashboard"
      navItems={organizerNav}
      profileSubtitle="Manage events, ticket inventory & live check-ins"
      variant="organizer"
    />
  );
};

