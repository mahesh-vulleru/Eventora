# Eventora — Team Allocation & Collaboration Rules

## Team Roles & Folder Ownership
- **Team Lead**: Architecture, `client/src/components/shared/`, `client/src/routes/`, `server/src/config/`, `server/src/middleware/`, `docs/`, PR reviews.
- **Member 1 (Customer Dashboard)**: `client/src/pages/customer/`, `client/src/layouts/CustomerLayout.tsx`, `server/src/modules/bookings/`, `server/src/modules/tickets/`.
- **Member 2 (Organizer Dashboard)**: `client/src/pages/organizer/`, `client/src/layouts/OrganizerLayout.tsx`, `server/src/modules/events/`, `server/src/modules/checkin/`.
- **Member 3 (Admin Dashboard)**: `client/src/pages/admin/`, `client/src/layouts/AdminLayout.tsx`, `server/src/modules/users/`, `server/src/modules/organizers/`, `server/src/modules/payments/`.

## Git Branching Rules
- Work directly from `main` using feature branches. **Do not create a `develop` branch.**
- **Never push directly to `main`.**
- Branch naming: `feat/<role>-<short-description>` (e.g., `feat/customer-qr-tickets`, `feat/organizer-event-wizard`, `feat/admin-kyc-queue`).

## Component & API Contract Rules
- Shared UI primitives live in `client/src/components/common/` and `client/src/components/shared/`.
- Do not modify another member's dashboard folder without coordination.
- All new endpoints must be documented in `docs/API_CONTRACT.md` before frontend integration.

## Pull Request & Testing Requirements
- Run `npm run typecheck`, `npm run lint`, and `npm run build` in both `client/` and `server/` before opening a PR.
- Keep PRs focused on a single feature branch and request Team Lead review.
