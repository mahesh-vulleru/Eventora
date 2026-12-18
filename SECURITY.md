# Security Policy

## Implemented Controls
- **Authentication**: Stateless JWT (`Bearer` token) signed with `JWT_SECRET` and verified by `authenticate` middleware.
- **Authorization**: Role-based access control via `authorizeRoles('customer' | 'organizer' | 'admin')`.
- **Passwords**: Hashed with `bcryptjs` (cost factor 12); `passwordHash` excluded from queries (`select: false`).
- **Validation**: Zod schemas via `validateRequest` middleware.
- **HTTP Headers & CORS**: `helmet()` and `cors({ origin: env.CLIENT_URL, credentials: true })`.
- **Secrets**: `.env` and `.env.*` are gitignored; only `.env.example` templates are committed.

## Reporting a Vulnerability
Please report security issues privately to the repository maintainer before opening a public issue.
