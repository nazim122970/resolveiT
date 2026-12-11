import dotenv from 'dotenv';
dotenv.config();

const production = process.env.NODE_ENV === 'production';
const secret = process.env.SESSION_SECRET || (production ? '' : 'local-development-secret-change-me-32chars');
if (production && secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters in production.');

export const config = {
  port: Number(process.env.PORT || 3000),
  production,
  sessionSecret: secret,
  databasePath: process.env.DATABASE_PATH || './data/resolveit.sqlite',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 12),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  allowDemoSeed: process.env.ALLOW_DEMO_SEED !== 'false'
};
