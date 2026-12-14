import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SectionPlaceholder } from '@/components/shared/SectionPlaceholder';
import { AdminLayout } from '@/layouts/AdminLayout';
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { OrganizerLayout } from '@/layouts/OrganizerLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { CustomerOverviewPage } from '@/pages/customer/CustomerOverviewPage';
import { OrganizerOverviewPage } from '@/pages/organizer/OrganizerOverviewPage';
import { CategoriesPage } from '@/pages/public/CategoriesPage';
import { EventDetailPage } from '@/pages/public/EventDetailPage';
import { EventsPage } from '@/pages/public/EventsPage';
import { HomePage } from '@/pages/public/HomePage';
import { LoginPage } from '@/pages/public/LoginPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { ProtectedRoute } from './ProtectedRoute';

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:slug" element={<EventDetailPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Customer Dashboard Routes */}
        <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
          <Route path="/app" element={<CustomerLayout />}>
            <Route index element={<CustomerOverviewPage />} />
            <Route
              path="bookings"
              element={
                <SectionPlaceholder
                  title="My Bookings"
                  subtitle="View booking history, statuses, and receipts."
                  endpoint="GET /api/v1/bookings/my"
                  owner="Member 1 (Customer)"
                />
              }
            />
            <Route
              path="tickets"
              element={
                <SectionPlaceholder
                  title="My Tickets"
                  subtitle="Access QR passes and event entry details."
                  endpoint="GET /api/v1/tickets/my"
                  owner="Member 1 (Customer)"
                />
              }
            />
            <Route
              path="favorites"
              element={
                <SectionPlaceholder
                  title="Favorites"
                  subtitle="Events you have bookmarked for later."
                  endpoint="GET /api/v1/favorites"
                  owner="Member 1 (Customer)"
                />
              }
            />
            <Route
              path="profile"
              element={
                <SectionPlaceholder
                  title="Profile Settings"
                  subtitle="Manage your personal details and notification preferences."
                  endpoint="GET /api/v1/users/me"
                  owner="Member 1 (Customer)"
                />
              }
            />
          </Route>
        </Route>

        {/* Organizer Dashboard Routes */}
        <Route element={<ProtectedRoute allowedRoles={['organizer']} />}>
          <Route path="/organizer" element={<OrganizerLayout />}>
            <Route index element={<OrganizerOverviewPage />} />
            <Route
              path="events"
              element={
                <SectionPlaceholder
                  title="Manage Events"
                  subtitle="Create, publish, and configure ticket tiers."
                  endpoint="GET /api/v1/organizer/events"
                  owner="Member 2 (Organizer)"
                />
              }
            />
            <Route
              path="bookings"
              element={
                <SectionPlaceholder
                  title="Event Bookings"
                  subtitle="Track customer orders and refund requests."
                  endpoint="GET /api/v1/organizer/bookings"
                  owner="Member 2 (Organizer)"
                />
              }
            />
            <Route
              path="attendees"
              element={
                <SectionPlaceholder
                  title="Attendees"
                  subtitle="Search attendee lists and export CSVs."
                  endpoint="GET /api/v1/organizer/attendees"
                  owner="Member 2 (Organizer)"
                />
              }
            />
            <Route
              path="analytics"
              element={
                <SectionPlaceholder
                  title="Analytics"
                  subtitle="Revenue, conversion, and ticket velocity charts."
                  endpoint="GET /api/v1/organizer/analytics"
                  owner="Member 2 (Organizer)"
                />
              }
            />
            <Route
              path="check-in"
              element={
                <SectionPlaceholder
                  title="QR Check-In"
                  subtitle="Validate attendee QR tickets at the venue gate."
                  endpoint="POST /api/v1/checkin/scan"
                  owner="Member 2 (Organizer)"
                />
              }
            />
          </Route>
        </Route>

        {/* Admin Dashboard Routes */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route
              path="users"
              element={
                <SectionPlaceholder
                  title="Users"
                  subtitle="Manage platform accounts and role assignments."
                  endpoint="GET /api/v1/admin/users"
                  owner="Member 3 (Admin)"
                />
              }
            />
            <Route
              path="organizers"
              element={
                <SectionPlaceholder
                  title="Organizers"
                  subtitle="Review and verify organizer applications."
                  endpoint="GET /api/v1/admin/organizers"
                  owner="Member 3 (Admin)"
                />
              }
            />
            <Route
              path="events"
              element={
                <SectionPlaceholder
                  title="All Events"
                  subtitle="Moderate published events and featured listings."
                  endpoint="GET /api/v1/admin/events"
                  owner="Member 3 (Admin)"
                />
              }
            />
            <Route
              path="bookings"
              element={
                <SectionPlaceholder
                  title="Platform Bookings"
                  subtitle="Inspect bookings across all organizers."
                  endpoint="GET /api/v1/admin/bookings"
                  owner="Member 3 (Admin)"
                />
              }
            />
            <Route
              path="transactions"
              element={
                <SectionPlaceholder
                  title="Transactions"
                  subtitle="Monitor Razorpay settlements, fees, and refunds."
                  endpoint="GET /api/v1/admin/transactions"
                  owner="Member 3 (Admin)"
                />
              }
            />
            <Route
              path="reports"
              element={
                <SectionPlaceholder
                  title="Reports"
                  subtitle="Generate financial and compliance reports."
                  endpoint="GET /api/v1/admin/reports"
                  owner="Member 3 (Admin)"
                />
              }
            />
            <Route
              path="settings"
              element={
                <SectionPlaceholder
                  title="Platform Settings"
                  subtitle="Configure global fees, categories, and feature flags."
                  endpoint="GET /api/v1/admin/settings"
                  owner="Member 3 (Admin)"
                />
              }
            />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
