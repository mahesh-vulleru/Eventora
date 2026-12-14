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
- **Events**: `GET /events/:slug` (published event details, media, public organizer profile, start/end date-times, and venue location)
- **Events**: `GET /events/:slug` (published event title, description, and active ticket categories with availability)
- **Events**: `GET /events/:slug` (published event title, description, bannerUrl, galleryUrls, startDate, endDate, venue, public organizer info, and active ticket categories with `availableQuantity`, `availability`, and `salesStartAt` accounting for `quantitySold` and active `InventoryHold`s)
- **Events**: `GET /events/:slug` (published event details, terms and conditions, schedule, venue, public organizer info, media, and active ticket categories)

## Planned Module Endpoints (Phase 2+)
- **Auth**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- **Events**: `GET /events`, `POST /organizer/events`
- **Bookings & Tickets**: `POST /bookings`, `GET /bookings/my`, `GET /tickets/my`
- **Check-In**: `POST /checkin/scan`
- **Admin**: `GET /admin/users`, `GET /admin/organizers`, `GET /admin/transactions`
