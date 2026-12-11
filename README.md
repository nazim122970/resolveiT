# ResolveIT

ResolveIT is a role-based university IT helpdesk application based on the supplied single-file demo. It keeps the demo's blue/purple identity, dashboard cards, ticket tables, status badges, role-specific navigation, responsive layout, and theme switch while adding real APIs, persistent storage, secure password hashing, session authentication, validation, audit history, and tests.

## Stack
- Node.js 20.11+
- Express REST API
- HTML5, CSS3, modular ES6 JavaScript (no frontend framework)
- SQLite via `better-sqlite3` for simple local deployment and reliable persistence
- `bcryptjs` password hashing, server-side sessions stored in SQLite
- Zod request validation, Helmet, rate limiting

SQLite was chosen to keep the app easy to run and self-contained. For larger multi-instance deployments, migrate the persistence layer to PostgreSQL and use a shared session store.

## Quick start
1. Install Node.js 20.11 or newer.
2. Copy `.env.example` to `.env`.
3. Set `SESSION_SECRET` to a random secret (32+ characters).
4. Install dependencies and initialize the database:
   ```bash
   npm install
   npm run db:init
   npm run db:seed
   npm start
   ```
5. Visit http://localhost:3000.

Development auto-restart:
```bash
npm run dev
```

## Demo seed accounts
Seed accounts are for local evaluation only. Change or remove them before any public deployment. Seed is disabled by default in production.

| Role | Email | Password |
|---|---|---|
| Student | 251-35-058@diu.edu.bd | demo123 |
| Technician | karim.tech@gmail.com | tech123 |
| Technician | salma@outlook.com | tech123 |
| Admin | admin@resolveit.com | admin123 |

Set `ALLOW_DEMO_SEED=false` for production. The seed script refuses to create demo users when `NODE_ENV=production` unless the explicit development override is changed. Do not deploy with demo credentials.

## Configuration
See `.env.example`. Important:
- `SESSION_SECRET`: mandatory in production, long random secret.
- `DATABASE_PATH`: SQLite file path; persistent volume required in deployment.
- `COOKIE_SECURE=true`: enable behind HTTPS in production.
- `SESSION_TTL_HOURS`: session lifetime.
- `ALLOW_DEMO_SEED`: controls demo seeding.

## Docker
```bash
cp .env.example .env
# Set SESSION_SECRET in .env
docker compose up --build
```
The named volume persists the database. Put the service behind an HTTPS reverse proxy and set secure cookies before exposing it publicly.

## Roles and permissions
- Student: create and read own tickets, comment on own tickets, see own dashboard.
- Technician: read assigned tickets, update assigned ticket status through allowed transitions, comment on assigned tickets.
- Admin: all tickets, assignment, status closure, assets, technician account creation, reports, and audit history.

Roles and permissions are checked by the API, not merely by frontend navigation.

## Ticket workflow
`Open -> In Progress -> Solved`; an admin can close an open/in-progress ticket as solved. A solved ticket can be reopened by an admin to Open. Every status and assignment update is recorded in ticket history.

## API overview
All API endpoints are under `/api`.
- `GET /api/health`
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/dashboard`
- `GET /api/tickets?search=&status=&page=&limit=`
- `POST /api/tickets`
- `GET /api/tickets/:id`
- `PATCH /api/tickets/:id/status`
- `PATCH /api/tickets/:id/assignment` (admin)
- `POST /api/tickets/:id/comments`
- `GET /api/assets`, `POST /api/assets` (admin)
- `GET /api/users`, `POST /api/users` (admin, technician creation)
- `GET /api/reports` (admin)
- `GET /api/audit` (admin)

Errors use a consistent JSON format `{ "error": "message" }`. Sessions are cookie-based; the frontend sends same-origin requests. CSRF protection uses same-site cookies plus an origin check on mutating API requests.

## Tests
```bash
npm test
```
Tests exercise validation, password hashing, role authorization helpers, and the database ticket workflow. Run integration tests with a fresh test database; tests do not use production data.

## Production checklist
- Use a unique `SESSION_SECRET`, HTTPS, `COOKIE_SECURE=true`.
- Disable demo seeding and remove demo accounts.
- Create real users with strong temporary passwords and require password reset (password reset email provider is not included).
- Restrict access at the network/reverse-proxy layer as appropriate.
- Configure monitored backups of the SQLite database and test restore.
- Use a single application instance for SQLite; for horizontal scaling, migrate to PostgreSQL and shared sessions.
- Configure SMTP/provider credentials before enabling email notifications (email delivery is not implemented).
- Run tests and dependency/security scans in CI.
- Set operational log retention, monitoring, and incident-response policy.

## Known limitations
This deliverable is a complete local-first application foundation, but it is not a turnkey hosted service. Email verification/password reset, file attachments, university SSO, SLA automation, external SMTP, and PostgreSQL multi-instance deployment are not included. These require provider, policy, and infrastructure configuration. No real secrets are shipped.
