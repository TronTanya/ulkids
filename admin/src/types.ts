export type AppKind = 'adult' | 'kids'

export type ByApp = {
  adult: number
  kids: number
  total: number
}

export type SeriesDay = {
  day: string
  opens: ByApp
  smilePays: ByApp
}

export type RecentEvent = {
  id: string
  app: AppKind
  type: 'app_open' | 'smile_pay'
  placeId: string | null
  createdAt: number
  day: string
}

export type AdminStats = {
  generatedAt: number
  today: string
  opens: { today: ByApp; all: ByApp }
  smilePays: { today: ByApp; all: ByApp }
  devices: { total: number; active24h: number }
  families: { total: number; linked: number }
  series: SeriesDay[]
  recent: RecentEvent[]
}

export type AdminTab = 'overview' | 'apps' | 'events'
