import type { AdminStats, ByApp, SeriesDay } from './types'

function by(adult: number, kids: number): ByApp {
  return { adult, kids, total: adult + kids }
}

function dayOffset(base: Date, offset: number): string {
  const d = new Date(base.getTime() + offset * 24 * 3600_000)
  return d.toISOString().slice(0, 10)
}

export function buildDemoStats(now = Date.now()): AdminStats {
  const today = new Date(now + 9 * 3600_000)
  const todayStr = today.toISOString().slice(0, 10)
  const series: SeriesDay[] = []
  for (let i = 13; i >= 0; i -= 1) {
    const day = dayOffset(today, -i)
    const adultOpens = 18 + ((13 - i) % 5) * 3
    const kidsOpens = 12 + ((13 - i) % 4) * 2
    const adultPays = 4 + ((13 - i) % 3)
    const kidsPays = 2 + ((13 - i) % 2)
    series.push({
      day,
      opens: by(adultOpens, kidsOpens),
      smilePays: by(adultPays, kidsPays),
    })
  }

  const opensAll = series.reduce(
    (acc, d) => by(acc.adult + d.opens.adult, acc.kids + d.opens.kids),
    by(0, 0),
  )
  const paysAll = series.reduce(
    (acc, d) => by(acc.adult + d.smilePays.adult, acc.kids + d.smilePays.kids),
    by(0, 0),
  )
  const last = series[series.length - 1]!

  return {
    generatedAt: now,
    today: todayStr,
    opens: { today: last.opens, all: opensAll },
    smilePays: { today: last.smilePays, all: paysAll },
    devices: { total: 128, active24h: 41 },
    families: { total: 37, linked: 24 },
    series,
    recent: [
      {
        id: 'demo-1',
        app: 'adult',
        type: 'smile_pay',
        placeId: 'place-cafe-1',
        createdAt: now - 4 * 60_000,
        day: todayStr,
      },
      {
        id: 'demo-2',
        app: 'kids',
        type: 'app_open',
        placeId: null,
        createdAt: now - 12 * 60_000,
        day: todayStr,
      },
      {
        id: 'demo-3',
        app: 'adult',
        type: 'app_open',
        placeId: null,
        createdAt: now - 18 * 60_000,
        day: todayStr,
      },
      {
        id: 'demo-4',
        app: 'kids',
        type: 'smile_pay',
        placeId: 'place-museum-1',
        createdAt: now - 35 * 60_000,
        day: todayStr,
      },
      {
        id: 'demo-5',
        app: 'adult',
        type: 'smile_pay',
        placeId: 'place-coffee-1',
        createdAt: now - 52 * 60_000,
        day: todayStr,
      },
    ],
  }
}
