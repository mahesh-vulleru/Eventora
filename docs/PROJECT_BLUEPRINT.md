# Eventora — Project Blueprint

**Tagline:** Discover. Book. Experience.

## Architecture Overview
Eventora is a full-stack TypeScript monorepo:
- `client/` — React 18, Vite, Tailwind CSS v4, React Router DOM, TanStack Query, Axios, Framer Motion, Recharts, React Hook Form + Zod.
- `server/` — Node.js, Express.js, TypeScript, MongoDB/Mongoose, JWT, Zod, Helmet, CORS, Morgan, Socket.IO.
- `docs/` — Architecture, API contracts, database schema, team allocation, and roadmap.

## Multi-Role Dashboards
1. **Public (`/`, `/events`, `/events/:slug`, `/categories`, `/login`, `/register`)**
2. **Customer Dashboard (`/app/*`)** — Bookings, QR Tickets, Favorites, Profile.
3. **Organizer Dashboard (`/organizer/*`)** — Event creation, Bookings, Attendees, Analytics, QR Check-In.
4. **Admin Dashboard (`/admin/*`)** — Users, Organizers, Events, Bookings, Transactions, Reports, Settings.
