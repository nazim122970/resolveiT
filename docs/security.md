# Security notes

Before internet-facing production:
- Set a strong unique SESSION_SECRET and COOKIE_SECURE=true behind HTTPS.
- Disable demo seeding; remove demo users and rotate all credentials.
- Configure trusted proxy settings for the actual deployment.
- Review CSP and add only required providers.
- Add account activation/password-reset workflow and stronger password policy.
- Add CSRF token strategy if cross-site flows or relaxed SameSite cookie settings are introduced.
- Configure backups, monitoring, dependency scanning, and incident response.
- Consider PostgreSQL/shared session storage for multi-instance hosting.
