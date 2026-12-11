# Architecture

ResolveIT is a modular monolith: one Node.js/Express process serves the static frontend and same-origin REST API. SQLite provides persistence for a single-instance deployment.

## Request flow
Browser -> Express middleware (Helmet, JSON parsing, origin guard, session) -> route validation -> role/ownership authorization -> SQL queries/services -> JSON response.

## Security boundaries
- Session cookie is HttpOnly and SameSite=Strict; secure flag is configurable for HTTPS.
- Login rate-limited.
- Passwords hashed with bcryptjs.
- Zod validates request fields.
- Roles and ticket ownership checked server-side.
- Mutating requests reject cross-origin Origin values when supplied.
- SQL is parameterized.
- User-facing HTML escapes untrusted values.

## Scaling path
For multiple app instances, migrate SQLite to PostgreSQL, use a shared session store, add centralized logs/metrics, and run behind TLS reverse proxy.
