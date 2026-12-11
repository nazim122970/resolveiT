# REST API

All routes are same-origin under `/api`. JSON request/response. Authentication uses session cookie.

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | /health | Public | Health check |
| POST | /auth/login | Public | Sign in |
| GET | /auth/me | Signed in | Current user |
| POST | /auth/logout | Signed in | Destroy session |
| GET | /dashboard | Signed in | Role-scoped metrics |
| GET | /tickets | Signed in | Scoped/filterable list |
| POST | /tickets | Student | Create ticket |
| GET | /tickets/:id | Authorized ticket viewer | Details/comments/history |
| PATCH | /tickets/:id/status | Technician/Admin | Status workflow |
| PATCH | /tickets/:id/assignment | Admin | Assign technician |
| POST | /tickets/:id/comments | Authorized ticket viewer | Add comment |
| GET/POST | /assets | Admin | Asset list/create |
| GET/POST | /users | Admin | User list/create technician |
| GET | /reports | Admin | Category and technician metrics |
| GET | /audit | Admin | Recent ticket events |
| GET | /notifications | Signed in | User notifications |
| PATCH | /notifications/:id/read | Signed in | Mark own notification read |
