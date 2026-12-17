# Eventora

**Discover. Book. Experience.**

Eventora is a full-stack Event Management and Ticket Booking Platform with dedicated **Customer**, **Organizer**, and **Administrator** dashboards.

## Tech Stack
- **Frontend**: React, Vite, TypeScript, Tailwind CSS v4, React Router DOM, TanStack Query, Axios, Lucide React, Framer Motion, Recharts, React Hook Form, Zod
- **Backend**: Node.js, Express.js, TypeScript, MongoDB, Mongoose, JWT, bcryptjs, Zod, Helmet, CORS, Morgan, Socket.IO
- **Integrations (Foundation)**: Razorpay, Cloudinary, Nodemailer

## Project Structure
```text
Eventora/
  client/        # React + Vite + TypeScript frontend
    src/
      components/
      config/
      contexts/
      features/
      layouts/
      pages/
      routes/
      services/
      styles/
      types/
      utils/
  server/        # Node.js + Express + TypeScript backend
    src/
      config/
      middleware/
      modules/
      scripts/
      tests/
      utils/
  docs/          # Architecture, API contract, schema, and team docs
```

## Setup & Local Development

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
- Runs on `http://localhost:5000`
- Health Check: `GET http://localhost:5000/api/v1/health`

### 2. Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
- Runs on `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)

## Environment Variables
See [server/.env.example](server/.env.example) and [client/.env.example](client/.env.example). Never commit `.env` files.

## API Overview (`/api/v1`)
- `GET /health` — API health check
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET /users/me`, `PATCH /users/me`, `POST /users/change-password`
- `GET /categories`
- `GET /events`, `GET /events/:slug`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id`
- `GET /organizers/dashboard`, `GET /organizers/events`, `PUT /organizers/profile`, `GET /organizers/:id`
- `GET /tickets/my`, `GET /tickets/:id/availability`, `POST /tickets/holds`, `DELETE /tickets/holds/:id`
- `POST /bookings`, `GET /bookings/my`, `GET /bookings/:id`, `POST /bookings/:id/cancel`
- `POST /payments/create`, `POST /payments/verify`, `GET /payments/:id`
- `POST /checkin/verify`, `POST /checkin/scan`, `GET /checkin/history`
- `GET /admin/dashboard`, `GET /admin/users`, `GET /admin/events`, `GET /admin/bookings`, `GET /admin/reports`
- `GET /notifications/my`, `PATCH /notifications/:id/read`

## Testing & Verification
```bash
# Frontend
cd client && npm run lint && npm run build

# Backend
cd server && npm run typecheck && npm run build
```

## Screenshots
_Screenshots placeholder — add Customer, Organizer, and Admin dashboard captures here._
