# Eventora — API Contract (v1)

Base URL: `/api/v1`

## Standard Response Envelope
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```

## Health Check
- `GET /api/v1/health` -> `200 OK`
```json
{
  "success": true,
  "message": "Eventora API is running"
}
```

## Planned Module Endpoints (Phase 2+)
- **Auth**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- **Events**: `GET /events`, `GET /events/:slug`, `POST /organizer/events`
- **Bookings & Tickets**: `POST /bookings`, `GET /bookings/my`, `GET /tickets/my`
- **Check-In**: `POST /checkin/scan`
- **Admin**: `GET /admin/users`, `GET /admin/organizers`, `GET /admin/transactions`
