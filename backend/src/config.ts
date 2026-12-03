/** Server configuration from environment variables (see .env.example). */
export type Config = {
  port: number
  host: string
  databasePath: string
  /** HMAC secret for device tokens. Must be set in production. */
  serverSecret: string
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
  if (production && secret.length < 32) {
    throw new Error('SERVER_SECRET must be set (at least 32 characters) in production')
  }
  return {
    port: Number(env.PORT ?? 8080),
    host: env.HOST ?? '0.0.0.0',
    databasePath: env.DATABASE_PATH ?? './data/ulybka.sqlite',
    serverSecret: secret || 'dev-only-secret-change-me-dev-only-secret',
    corsOrigins: (env.CORS_ORIGINS ?? '*')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    visitRadiusM: Number(env.VISIT_RADIUS_M ?? 150),
    maxAccuracyM: Number(env.MAX_ACCURACY_M ?? 200),
    maxProgressBytes: Number(env.MAX_PROGRESS_BYTES ?? 262_144),
    production,
  }
}
