import { buildApp } from './app.ts'
import { loadConfig } from './config.ts'
import { openDb } from './db.ts'
import { loadPlaces } from './places.ts'

const config = loadConfig()
const db = openDb(config.databasePath)
const app = buildApp({ config, db, places: loadPlaces() })

const shutdown = async () => {
  await app.close()
  db.close()
  process.exit(0)
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

app
  .listen({ port: config.port, host: config.host })
  .then((address) => console.log(`Ulybka API listening on ${address}`))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
