# Ulybka Kids — Architecture

**Product:** mobile-first kids app «Улыбка» (Ulybka Kids)  
**Delivery:** Web (Vite) + Capacitor Android/iOS  
**Persistence:** LocalStorage only (no backend in current stage)

---

## 1. High-level view

```
┌─────────────────────────────────────────────────────────────┐
│                         App.tsx                              │
│  tab state · dialog state · a11y live region · music hook   │
├──────────────┬──────────────┬──────────────┬────────────────┤
│ HomeScreen   │ MapScreen*   │ PetScreen    │ Achievements / │
│              │              │              │ Profile        │
├──────────────┴──────────────┴──────────────┴────────────────┤
│                     useGameState (controller)                │
│   care · sleep · tasks · shop · pay · visit · wardrobe · XP  │
├─────────────────────────────────────────────────────────────┤
│ Domain modules (pure)                                        │
│  game/*  map/rewards  home/smilePayment  rewards/*  profile │
├─────────────────────────────────────────────────────────────┤
│ storage.ts → localStorage['ulybka.game.v1']                  │
│ profilePrefs / backgroundMusic → separate small keys         │
└─────────────────────────────────────────────────────────────┘
         │                              │
         ▼                              ▼
   2GIS MapGL (+ clusterer)      Capacitor App / Geolocation
         │ fallback
         ▼
   Leaflet + Carto/OSM tiles
```

There is **no client-side router**. Navigation is a `TabId` union in `App.tsx` (`home | map | pet | achievements | profile`) plus two global dialogs (`task`, `shop`).

---

## 2. Runtime layers

### 2.1 Presentation

| Area | Responsibility |
|---|---|
| `screens/*` | Full-tab layouts; compose components + call `game.*` |
| `components/*` | Reusable controls (BottomNav, Modal, dialogs, pet HUD, room) |
| `game/usePetRoom.ts` | Pointer minigames, room animations, speech hooks |
| `audio/*` | Background track, preference, Capacitor/visibility pause |

### 2.2 Application controller

`useGameState` owns:

- React `state` + `stateRef` mirror for sync reads in callbacks
- Time sync via `advanceGameTime` (interval, visibility, Capacitor `appStateChange`)
- Care confirms, tasks, shop, wardrobe, exchange, home/map payments, visits
- Ephemeral UI fields: `brief`, `anim`, `status`, `now`

Screens should not mutate `GameState` directly.

### 2.3 Domain (pure functions)

| Module | Concern |
|---|---|
| `careActions`, `sleep`, `timeTick` | Needs, sleep schedule, awake decay |
| `task`, `xp`, `stats`, `shop`, `energyTopUp` | Economy and daily quest |
| `dialogue` | Speech priority |
| `map/rewards`, `map/wardrobe` | Badges, outfits, equip rules |
| `home/smilePayment` | Simulated home canteen payment + history row |
| `rewards/catalog`, `exchange`, `progress` | Bonus shop and achievement progress UI |
| `profile/purchases`, `profilePrefs` | History presentation and light prefs |
| `balanceConfig`, `ids` | Tunables and stable string IDs |

### 2.4 Persistence

- **Canonical game blob:** `STORAGE_KEY = 'ulybka.game.v1'`  
  Schema version is **inside** JSON (`GAME_SCHEMA_VERSION = 2`), not the key suffix.
- Load path: `JSON.parse` → `normalizeState` (migrations / clamps) → fallback `createInitialState`.
- Save path: every `state` change from `useGameState` effect → `saveGameState`.
- Ancillary keys: profile name, notifications-read flag, music enabled.

### 2.5 Map subsystem

```
MapScreen
  ├─ useMapGl(retryToken)     primary: @2gis/mapgl + clusterer
  ├─ useOsmMap(enabled)       fallback when MapGL status === error
  └─ geolocation.ts           Cap Geolocation / browser watch
```

Config: `getMapKey()` / `getMapStyleId()` from Vite env. Catalog of terminals lives in `map/catalog.ts` (static POIs around Yakutsk).

---

## 3. Game state model

Core type: `GameState` (`src/game/types.ts`).

| Field group | Meaning |
|---|---|
| `level`, `xp` | Player progression |
| `playerEnergy` | Spendable **bonuses** (UI ⚡ bar) — naming is historical |
| `pet.{hunger,energy,mood}` | Need meters 0–100 |
| `completedTaskIds` | Daily / achievement task completion markers |
| `ownedItemIds` | Shop toys |
| `completedCareCount` | Care actions for rewards progress |
| `unlockedBadgeIds` / `unlockedOutfitIds` | Map/partner unlocks |
| `equippedClothingId` / `equippedAccessoryId` | Wardrobe slots |
| `rewardEventIds` | Dedup for purchase/visit rewards |
| `unlockedPlaceIds` | Bonus-shop map unlocks |
| `purchaseHistory` | Persisted payment rows (Home path today) |
| `lastTickAt`, `awakeRemainderMs`, `sleepEndsAt` | Time / sleep simulation |

**Naming note:** UI «бонусы» are stored as `playerEnergy`; pet stamina is `pet.energy`.

---

## 4. Major user flows

### 4.1 Pet care

PetScreen → room pointers / CareActions → `confirmFeed|Wash|Play|Clean|Sleep` → `applyCareAction` → XP + need updates → save.

Sleep: XP at start; energy recovery when `resolveSleepIfDue` fires via `advanceGameTime`. Early wake skips remaining energy recover.

### 4.2 Daily task

TaskDialog → `submitTask` → `task.ts` scoring → bonuses / completion ids → achievements progress consumers.

### 4.3 Map rewards

- **first_purchase:** demo approve → `completePlacePurchase` → `applyPlacePurchase` + Home-like bonus/energy extras.
- **verified_visit:** button → `completeVerifiedVisit` (no geofence in current code).
- Wardrobe equip via ShopDialog wardrobe tab → `wearOutfit` / `clearOutfit`.

### 4.4 Home smile pay

HomeScreen phase machine → `completeHomePayment` → `applyHomePayment` (dedupe by `transactionId`, append `purchaseHistory`, unlock school place reward once).

### 4.5 Bonus exchange

AchievementsScreen → `exchangeBonus` → `rewards/exchange.ts` (energy packs; skin/place offers gated `available: false`).

---

## 5. Cross-cutting concerns

### Accessibility

- Modals use `role="dialog"` + Escape + return-focus intent.
- Live region in `App` for pet status strings.
- Gaps: focus trap, some missing `returnFocusRef`, care `aria-disabled` without `disabled`.

### Audio

`useBackgroundMusic` + `backgroundMusic.ts`: preference in LocalStorage; unlock after user gesture; pause on hidden / Cap background.

### Platform

Capacitor wraps `dist/`. Plugins in use: App, Geolocation. Map and audio behavior differ slightly Web vs WebView (origins, autoplay, `_blank` links).

### Testing

Vitest (`src/**/*.test.ts`), node environment. Domain modules are well covered relative to UI; no component/E2E suite yet.

---

## 6. Build and native pipeline

```
npm run build     → tsc -b && vite build → dist/
npm run lint      → oxlint
npm run test:run  → vitest run
npm run cap:sync  → build + cap sync into android/ios
```

Vite ignores watching `android/`, `ios/`, `dist/` to avoid reload loops during sync.

---

## 7. Trust boundaries

| Boundary | Current design |
|---|---|
| Child device storage | Trusted; all economy is local and forgeable |
| Payment | **Not trusted as money movement** — UI simulator only |
| Map API key | Public client secret; protect via provider allowlists/quotas |
| Location | Foreground-only intent; visit rewards not yet proximity-bound |
| Backend | None — no auth, no sync across devices |

Future real payments / accounts will require a server-side settlement boundary; do not embed banking secrets in the app.

---

## 8. Related docs

- Defects and command evidence: `docs/PROJECT_AUDIT.md`
- Prioritized next work: `docs/DEVELOPMENT_ROADMAP.md`
