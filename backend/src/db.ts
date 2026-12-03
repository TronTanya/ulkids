import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ANALYTICS_MIGRATIONS } from './analytics.ts'
import { FAMILY_MIGRATIONS } from './family.ts'

/**
 * SQLite storage (built into Node 22 — no native build step).
 * Privacy: no child names, no coordinates, no movement history are stored.
 */
export type Db = DatabaseSync

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS devices (
     id TEXT PRIMARY KEY,
     created_at INTEGER NOT NULL,
     last_seen_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS visits (
     id TEXT PRIMARY KEY,
     device_id TEXT NOT NULL REFERENCES devices(id),
     place_id TEXT NOT NULL,
     day TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     UNIQUE (device_id, place_id, day)
   )`,
  `CREATE TABLE IF NOT EXISTS payments (
     device_id TEXT NOT NULL REFERENCES devices(id),
     id TEXT NOT NULL,
     place_id TEXT,
     offer_id TEXT,
     amount INTEGER NOT NULL,
     currency TEXT NOT NULL,
     status TEXT NOT NULL,
     failure_reason TEXT,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     PRIMARY KEY (device_id, id)
   )`,
  `CREATE TABLE IF NOT EXISTS progress (
     device_id TEXT PRIMARY KEY REFERENCES devices(id),
     version INTEGER NOT NULL,
     state TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
]

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  for (const sql of [...MIGRATIONS, ...FAMILY_MIGRATIONS, ...ANALYTICS_MIGRATIONS]) db.exec(sql)
  return db
}
