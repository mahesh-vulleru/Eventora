# Eventora — Database Schema

15 Mongoose models are scaffolded in `server/src/modules/`:

1. `User` (`users`) — Auth & role (`customer`, `organizer`, `admin`). Unique index on `email`.
2. `Organizer` (`organizers`) — Organization profile (`organizationName`, `description`, `logoUrl`, `website`, `verificationStatus`). Unique index on `slug`.
3. `OrganizerMember` (`organizermembers`) — Team membership (`owner`, `manager`, `checkin_staff`). Compound unique index `{ organizerId: 1, userId: 1 }`.
4. `Category` (`categories`) — Event categories. Unique indexes on `name`, `slug`.
5. `Event` (`events`) — Event metadata, banner/gallery URLs, venue, dates, status. Text index on `title`, `summary`, `tags`.
5. `Event` (`events`) — Event metadata (`title`, `description`, `termsAndConditions`, `bannerUrl`, `galleryUrls`), `organizerId` reference, `startDate`, `endDate`, `schedule`, `venue` (`name`, `address`, `city`, `country`, `isOnline`), `status`. Text index on `title`, `summary`, `tags`.
6. `TicketType` (`tickettypes`) — Tiered pricing & inventory per event.
7. `InventoryHold` (`inventoryholds`) — Temporary seat/ticket holds with TTL index on `expiresAt`.
8. `Booking` (`bookings`) — Customer orders with line items and totals. Unique index on `bookingReference`.
9. `Payment` (`payments`) — Razorpay/payment gateway records.
10. `Ticket` (`tickets`) — Individual QR-enabled tickets. Unique index on `ticketCode`.
11. `Refund` (`refunds`) — Refund requests and settlement status.
12. `Coupon` (`coupons`) — Promotional discount codes. Unique index on `code`.
13. `Review` (`reviews`) — Event ratings & comments. Compound unique index `{ eventId: 1, userId: 1 }`.
14. `Notification` (`notifications`) — In-app user notifications.
15. `AuditLog` (`auditlogs`) — Security & admin audit trail.
