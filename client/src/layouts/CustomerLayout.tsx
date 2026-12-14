import React from 'react';
import { CalendarCheck, Heart, LayoutDashboard, Ticket, User } from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/shared/DashboardShell';

const customerNav: NavItem[] = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
  { label: 'My Bookings', to: '/app/bookings', icon: CalendarCheck },
  { label: 'My Tickets', to: '/app/tickets', icon: Ticket },
  { label: 'Favorites', to: '/app/favorites', icon: Heart },
  { label: 'Profile', to: '/app/profile', icon: User },
];

export const CustomerLayout: React.FC = () => {
  return (
    <DashboardShell
      roleLabel="Customer Dashboard"
      navItems={customerNav}
      profileSubtitle="Discover events, manage bookings & QR tickets"
    />
  );
};

