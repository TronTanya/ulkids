/** Server configuration from environment variables (see .env.example). */
export type Config = {
  port: number
  host: string
  databasePath: string
  /** HMAC secret for device tokens. Must be set in production. */
  serverSecret: string
  /** Admin panel password (`X-Admin-Token` header). Set via ADMIN_PASSWORD or ADMIN_TOKEN. */
  adminToken: string
  /** Allowed browser origins, comma separated; '*' allows any (dev only). */
  corsOrigins: string[]
  /** How close (metres) a child must be to confirm a visit. */
  visitRadiusM: number
  /** Reject location fixes less precise than this (metres). */
  maxAccuracyM: number
  /** Max JSON size of a progress backup (bytes). */
  maxProgressBytes: number
  production: boolean
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const production = env.NODE_ENV === 'production'
  const secret = (env.SERVER_SECRET ?? '').trim()
  const adminToken = (env.ADMIN_PASSWORD ?? env.ADMIN_TOKEN ?? '').trim()
  const corsOrigins = (env.CORS_ORIGINS ?? (production ? '' : '*'))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (production && (secret.length < 32 || secret.includes('dev-only-secret'))) {
    throw new Error('SERVER_SECRET must be a strong secret (32+ chars, not the dev default)')
  }
  if (
    production &&
    (adminToken.length < 8 ||
      adminToken === 'dev-admin-token' ||
      adminToken.startsWith('dev-admin'))
  ) {
    throw new Error(
      'ADMIN_PASSWORD (or ADMIN_TOKEN) must be set in production (8+ chars, not the dev default)',
    )
  }
  if (production && (corsOrigins.length === 0 || corsOrigins.includes('*'))) {
    throw new Error('CORS_ORIGINS must list explicit origins in production (not *)')
  }
  return {
    port: Number(env.PORT ?? 8080),
    host: env.HOST ?? '0.0.0.0',
    databasePath: env.DATABASE_PATH ?? './data/ulybka.sqlite',
    serverSecret: secret || 'dev-only-secret-change-me-dev-only-secret',
    adminToken: adminToken || 'dev-admin-token',
    corsOrigins,
    visitRadiusM: Number(env.VISIT_RADIUS_M ?? 150),
    maxAccuracyM: Number(env.MAX_ACCURACY_M ?? 200),
    maxProgressBytes: Number(env.MAX_PROGRESS_BYTES ?? 262_144),
    production,
  }
}
