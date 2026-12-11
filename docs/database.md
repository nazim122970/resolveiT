# Database

Schema is created idempotently by `server/src/db/database.js`. `npm run db:init` initializes the configured SQLite database.

Tables: users, tickets, comments, ticket_history, assets, notifications. Foreign keys enforce ownership relationships; indexes cover requester, technician, and status ticket filters. WAL mode is enabled.

Back up the database file and its WAL safely using SQLite's backup facilities or a consistent snapshot, and test restore procedures.
