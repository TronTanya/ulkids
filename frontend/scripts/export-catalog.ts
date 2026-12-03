/**
 * Exports the place catalog (single source of truth: src/map/catalog.ts)
 * to the backend: ../backend/src/data/places.json.
 * Run: npm run export:catalog
 */
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TERMINAL_CATALOG } from '../src/map/catalog'

const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '../../backend/src/data/places.json')
writeFileSync(out, `${JSON.stringify(TERMINAL_CATALOG, null, 2)}\n`)
console.log(`Exported ${TERMINAL_CATALOG.length} places → ${out}`)
