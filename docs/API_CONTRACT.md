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

## Implemented Module Endpoints
- **Auth**: `POST /auth/register` (customer registration), `POST /auth/login`, `GET /auth/me` (Bearer token required)
- **Events**: `GET /events?page=1&limit=12` (published event catalog; response metadata includes `page`, `limit`, `total`, and `totalPages`)
- **Events**: `GET /events/:slug` (published event details: title, description, banner and gallery, date/time, venue, organizer profile, ticket categories and availability, schedule, and terms and conditions)
- **Bookings**: `POST /bookings`, `GET /bookings/my`, `GET /bookings/my/all`, `GET /bookings/my/summary`, `GET /bookings/my/activity`, `GET /bookings/:id`, `POST /bookings/:id/cancel` (customer Bearer token required)
- **Favorites**: `GET /favorites`, `GET /favorites/:slug`, `POST /favorites/:slug`, `DELETE /favorites/:slug` (customer Bearer token required)
- **Recently Viewed**: `GET /users/me/recently-viewed`, `POST /users/me/recently-viewed/:slug` (customer Bearer token required; returns the 8 most recently viewed published events)
- **Recommendations**: `GET /recommendations/events` (customer Bearer token required; returns upcoming events ranked from saved/viewed categories, with featured upcoming events as fallback)

## Planned Module Endpoints (Phase 2+)
- **Events**: `POST /organizer/events`
- **Tickets**: `GET /tickets/my`
- **Check-In**: `POST /checkin/scan`
- **Admin**: `GET /admin/users`, `GET /admin/organizers`, `GET /admin/transactions`

Favorites responses include the customer's saved published events and a count; adding an existing favorite and removing a missing favorite are safe to repeat.
Opening a published event while signed in as a customer records or updates that event's recent-view timestamp.