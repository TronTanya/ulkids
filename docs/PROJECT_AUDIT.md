# Ulybka Kids — Technical Audit

**Date:** 2026-12-01  
**Repository:** https://github.com/TronTanya/ulkids  
**Scope:** Read-only audit of structure, TypeScript, game logic, UI handlers, storage, external APIs, Capacitor Android/iOS.  
**Constraint for this stage:** business logic and UI were **not** modified; only documentation was added.

---

## 1. Executive summary

The web app builds and unit-tests cleanly. Gameplay is centered on a single React controller (`useGameState`) with LocalStorage persistence. Map has a dual engine (2GIS MapGL → OSM/Leaflet fallback). Payments are **local simulators**, not a PSP.

**Ship blockers for native:** unsynced Capacitor web assets, missing Android cordova-plugins stub, machine-specific JDK path in `android/gradle.properties`, placeholder `com.example.ulybka`.

**Product blockers for real payments:** Home/Map smile-pay is approve/decline UI without official banking API (by project rules this must stay mocked until an official API is provided).

---

## 2. Verification commands (executed)

| Command | Result | Notes |
|---|---|---|
| `git status -sb` | Dirty working tree | Many modified + untracked files; **not deleted** |
| `npx tsc -b` | Exit **0** | No type errors |
| `npm run lint` (`oxlint`) | Exit **0** | **12 warnings** (refs-during-render, set-state-in-effect, triple-slash, exhaustive-deps) |
| `npm run build` | Exit **0** | Chunk `index-*.js` ~534 kB (warning >500 kB); MP3 ~3.4 MB in bundle |
| `npm run test:run` | Exit **0** | **16** files, **64** tests passed |

Git at audit time:
- Branch: `main...origin/main`
- HEAD: `9a61aac Initial commit: Ulybka kids app.`
- Large uncommitted delta (~42 tracked paths changed + new tests / `smilePayment` / OSM map / `balanceConfig`)

---

## 3. Structure and dependencies

### 3.1 Layout

```
src/
  App.tsx, main.tsx, index.css, App.css
  audio/          background music + preference
  components/     shared UI (nav, dialogs, pet room pieces)
  game/           state, care, sleep, tasks, XP, storage, room
  home/           smile payment simulator
  map/            2GIS + OSM, catalog, geo, rewards, wardrobe
  profile/        name/notifications prefs, purchase list helpers
  rewards/        bonus catalog, exchange, progress
  screens/        Home, Map, Pet, Achievements, Profile
  ui/             icon paths
android/, ios/    Capacitor native shells
public/           static assets
```

### 3.2 Runtime stack (`package.json`)

| Package | Role |
|---|---|
| `react` / `react-dom` ^19.3 | UI |
| `vite` ^8.4 + `@vitejs/plugin-react` | Bundler |
| `typescript` ~7.0 | Types (`tsc -b` in build) |
| `@2gis/mapgl`, `@2gis/mapgl-clusterer` | Primary map |
| `leaflet` + `@types/leaflet` | OSM fallback |
| `@capacitor/core`, `android`, `ios`, `cli` ^8.6 | Native shell |
| `@capacitor/app` | Lifecycle |
| `@capacitor/geolocation` | Location |
| `oxlint` | Lint |
| `vitest` | Unit tests |

No React Router — tab state lives in `App.tsx`. No backend client libraries.

### 3.3 Capacitor

`capacitor.config.ts`: `appId: com.example.ulybka`, `appName: Улыбка`, `webDir: dist`.

---

## 4. Imports and TypeScript

- **Strict project build passes** (`tsc -b` + Vite).
- No `any` / `@ts-ignore` found in audited `src/game`, `home`, `profile`, `rewards`, `audio`.
- `src/vite-env.d.ts` declares `VITE_2GIS_MAP_KEY` / `VITE_2GIS_STYLE_ID`; oxlint warns about triple-slash reference to MapGL globals.
- Lint warnings around refs assigned during render (`useGameState`, `useMapGl`, `useOsmMap`) and `setState` inside effects (`ShopDialog`, `TaskDialog`, `usePetRoom`, `useOsmMap`) — quality debt, not compile failures.

---

## 5. Unused / duplicated surface

### Unused or UI-unwired

| Symbol | Location | Notes |
|---|---|---|
| `topUpEnergy` / `replenishPlayerEnergy` | `useGameState` / `energyTopUp.ts` | Exposed, no screen calls |
| `hasTaskDot`, `achievements` | `useGameState` | Computed, never read by UI |
| `listAchievements` | `game/achievements.ts` | Parallel to rewards progress |
| `filterPlaces`, `FILTERS` | `map/catalog.ts` | No filter UI |
| `CAMERA_YAKUTIA`, `CITY_ZOOM` | `map/config.ts` | Unused exports |
| `flyTo` | `useMapGl` | Returned, unused by `MapScreen` |
| `listUnlockedBadges` / `listUnlockedOutfits` | `map/rewards.ts` | No external callers |
| Deprecated task constants | `task.ts` | Legacy aliases |
| Room walk leftovers | `roomLayout.ts`, `petActivity.ts` | Dead after walk removal |
| `.placeholder-screen`, `.map-filters` CSS | `App.css`, `MapScreen.css` | Leftover styles |

### Duplication

- Achievement models: `game/achievements.ts` vs `rewards/progress.ts` + `rewards/catalog.ts` (UI uses rewards).
- Smile-pay UX: Home (`smilePayment`) vs Map place card (same outcome enum, different UI).
- Purchase sorting in `storage`, `profile/purchases`, and home payment path.
- Map marker/user sync duplicated in `useMapGl` and `useOsmMap`.

---

## 6. Button / handler audit (screens)

| Screen | Verdict |
|---|---|
| **BottomNav / App dialogs** | Tabs, TaskDialog, ShopDialog wired to real game actions |
| **Home** | Profile, stats, smile-pay flow, history modals — all real (**demo payment**) |
| **Map** | Locate, markers, directions link, pay/visit/wardrobe/rewards — real; **«Повторить» broken after OSM failure** |
| **Pet** | Care minigames, shop, task, stats, profile — real; unavailable care still clickable |
| **Achievements** | Filters, detail CTAs, exchange — real; skin/place offers intentionally `available: false` («Скоро») |
| **Profile** | Name, music, notifications prefs, shortcuts — real |

No empty stub buttons that do nothing were found, except the map retry dead-end when OSM already failed, and soft-gated care buttons that still fire `onClick`.

---

## 7. Data storage

| Key | Module | Content |
|---|---|---|
| `ulybka.game.v1` | `game/storage.ts` | Full `GameState` (schema version **2** inside JSON) |
| `ulybka.profile.name` | `profile/profilePrefs.ts` | Display name |
| `ulybka.notifications.read` | `profile/profilePrefs.ts` | Bool |
| `ulybka.music.enabled` | `audio/backgroundMusic.ts` | Bool |

Migrations in `normalizeState`: legacy `stars` → bonuses; `equippedOutfitId` → clothing; `version < 2` wipes `purchaseHistory`; seeded rows dropped. Corrupt JSON → silent reset to `createInitialState`. Save errors swallowed.

---

## 8. External APIs and secrets

| Dependency | Usage | Risk |
|---|---|---|
| 2GIS MapGL CDN `https://mapgl.2gis.com/api/js` | `loadMapGl.ts` | Network block → fallback; 6s timeout |
| 2GIS API key | `VITE_2GIS_MAP_KEY` (Vite client env) | Embedded in bundle; domain allowlist may break Capacitor origins |
| Carto/OSM tiles | `useOsmMap.ts` | Public tiles; attribution present |
| 2GIS directions deep link | `MapScreen` `<a target="_blank">` | WebView behavior unverified |
| Smile payment | Local UI only | **No banking API** (correct for current rules) |
| Geolocation | Capacitor + browser | Permissions declared; visit rewards not geofenced |

`.env.example` documents keys; secrets must not be committed (`.env` is local).

---

## 9. Android / iOS

| Check | Status |
|---|---|
| `android/app/src/main/assets` (synced web) | **Missing** |
| `ios/App/App/public` (synced web) | **Missing** |
| `android/capacitor-cordova-android-plugins` | **Missing** (still included in `settings.gradle`) |
| `org.gradle.java.home` | Hard-coded Mac path under `/Users/tanya/...` |
| Permissions Android | `INTERNET`, coarse/fine location |
| Permissions iOS | `NSLocationWhenInUseUsageDescription` present |
| Bundle / application id | `com.example.ulybka` |
| `allowBackup` | `true` on Android |
| PrivacyInfo.xcprivacy | Not present in app tree |
| Plugins used by JS | `@capacitor/app`, `@capacitor/geolocation` — declared in package.json |

---

## 10. Defect register

Severity:
- **P0** — blocks native ship, leaves users stuck, or would be unacceptable if treated as production payments.
- **P1** — confirmed functional / data / a11y defects with clear code evidence.
- **P2** — dead code, polish, maintainability, or low-probability edges.

### 10.1 Confirmed defects

#### P0

| ID | File / function | Cause | Impact | Proposed fix |
|---|---|---|---|---|
| **P0-01** | `MapScreen` + `useOsmMap` (`useEffect` deps `[enabled]` only) | «Повторить» increments MapGL `retryToken` only; if OSM already failed while `enabled===true`, OSM does not reboot | User stuck on map error overlay when both engines fail | Pass `retryToken` into OSM boot / remount OSM on retry |
| **P0-02** | Native trees vs `dist/` | `cap sync` not applied; no `android/.../assets`, no `ios/.../public` | Native WebView has no web bundle | `npm run build && npx cap sync` before device runs |
| **P0-03** | `android/settings.gradle` | Includes missing `capacitor-cordova-android-plugins` | Gradle configure fails | Generated by `cap sync` |
| **P0-04** | `android/gradle.properties` → `org.gradle.java.home` | Absolute Mac JDK path committed | Android builds fail on Windows / other machines | Remove property or use local override outside git |
| **P0-05** | `capacitor.config.ts`, Android/iOS ids | Placeholder `com.example.ulybka` | Store rejection; painful ID migration later | Choose production reverse-DNS before release |
| **P0-06** | `home/smilePayment.ts`, Map pay UI | Manual approve/decline simulator | **If marketed as real pay** — false settlement / abuse | Keep clearly demo until official API; then replace |

#### P1

| ID | File / function | Cause | Impact | Proposed fix |
|---|---|---|---|---|
| **P1-01** | `usePetRoom.onPetPointerDown/Up` + `useGameState.tapPet` | Awake path always `beginPetting()` on down; up only `endPetting()` — never `onTapReaction` | Mood +2 / awake tap speech unreachable via normal petting | Call `tapPet` on short tap / end of petting, or apply mood in petting complete |
| **P1-02** | `useGameState.completePlacePurchase` | `setState` only when `result.ok`; Map path never appends `purchaseHistory` | Mutated `rewardEventIds` on «already unlocked» dropped; map pays absent from Home/Profile history | Persist mutated failure states; write purchase rows on approved map pay |
| **P1-03** | `useGameState.completeVerifiedVisit` | Same `ok`-only persist pattern as purchases | Possible lost `rewardEventIds` bookkeeping | Always apply returned `state` when mutated |
| **P1-04** | `applyHomePayment` | New `transactionId` always grants +20/+15 | Infinite bonus farm via Home UI | Daily/terminal cap or real settlement |
| **P1-05** | `MapScreen` «Отметить визит» | No proximity / geofence check | Rewards from anywhere | Gate by distance to place when locator available |
| **P1-06** | `storage.saveGameState` | Errors swallowed | Silent progress loss (quota / private mode) | Surface status; retry / in-memory dirty flag |
| **P1-07** | `storage.loadGameState` | Corrupt JSON → full reset | Total wipe of child progress | Backup previous blob; soft-fail UI |
| **P1-08** | `Modal.tsx` | Escape + initial focus only; no Tab trap | Keyboard focus escapes dialog | Focus trap |
| **P1-09** | `MapScreen` place modal | `returnFocusRef` never assigned | Focus lost after close | Set opener before open |
| **P1-10** | `CareActionButton` | `unavailable` sets `aria-disabled` but not `disabled` | Click still runs while announced disabled | `disabled={disabled \|\| unavailable}` |
| **P1-11** | Deploy config / MapGL | Empty or origin-mismatched `VITE_2GIS_MAP_KEY` | Permanent OSM / MapGL fail on device | Document key + Capacitor origin allowlist |

#### P2

| ID | File / function | Cause | Impact | Proposed fix |
|---|---|---|---|---|
| **P2-01** | Dialogue + sleep brief nulling | Sleep speech path dominates; `TAP_SPEECH_SLEEP` rarely useful beyond sleep tap | Dead/weak copy path | Clarify sleep tap UX |
| **P2-02** | Dual achievements | `game/achievements` unused by UI | Confusion / dead API | Remove or wire |
| **P2-03** | Dead map filters / CSS / `flyTo` / room walk exports | Feature removal incomplete | Noise | Clean up |
| **P2-04** | `timeTick` + save every ~1s | `lastTickAt` always updates | Extra LocalStorage writes | Save on meaningful deltas / debounce |
| **P2-05** | `task.todayKey` local midnight | TZ / travel day edges | Daily task early/late rollover | Document; optional UTC day key |
| **P2-06** | `normalizePurchase` amount fields | `typeof === 'number'` allows `NaN` | Bad history rows | Use `Number.isFinite` |
| **P2-07** | Bundle size | Large JS + 3.4 MB MP3 | Slow mobile first load | Code-split map/audio; compress audio |
| **P2-08** | `android:allowBackup="true"` | Default backup | Extractable game prefs | Disable/encrypt for kids app |
| **P2-09** | Version skew | npm `0.0.0` vs Android `1.0` | Release hygiene | Single version source |
| **P2-10** | Oxlint warnings | Refs in render / setState in effect | Future Strictness pain | Refactor per React guidance |
| **P2-11** | External `_blank` without Browser plugin | Capacitor WebView variance | Broken directions UX | `@capacitor/browser` |
| **P2-12** | `PetSprite` unused frame props | Animation wiring incomplete | Dead state | Wire or drop props |
| **P2-13** | Toy item no gameplay effect | Shop buy is cosmetic progress only | Low engagement | Optional care bonus when owned |

### 10.2 Potential risks (need app / device run)

| ID | Sev | Area | What to verify |
|---|---|---|---|
| **R-01** | P1 | Capacitor + MapGL | WebGL + key allowlist on `https://localhost` / `capacitor://localhost` |
| **R-02** | P1 | Directions link | `_blank` behavior in Android/iOS WebView |
| **R-03** | P1 | Audio | Autoplay unlock after gesture; pause on background |
| **R-04** | P1 | Geolocation | Permission prompts, watch accuracy, battery with watch left on |
| **R-05** | P2 | Strict Mode | Double `setState` side effects (speech/status) in care confirms |
| **R-06** | P2 | Multi-tab | Last LocalStorage writer wins |
| **R-07** | P2 | Store / kids | Privacy labels, location + kids category compliance |
| **R-08** | P2 | OSM tiles | Carto availability / ToS for production volume |

---

## 11. What is healthy

- TypeScript build and 64 unit tests pass on current tree.
- Clear domain split: pure reducers + one React controller.
- Schema migration path exists (`GAME_SCHEMA_VERSION = 2`).
- Map fallback strategy (MapGL → OSM) is intentional and documented in code.
- Foreground location permission strings/permissions present.
- No real banking keys or PSP SDKs in source (aligned with project rules).
- Screen buttons largely call real handlers rather than empty stubs.

---

## 12. Stage boundary

This stage produced documentation only:

- `docs/PROJECT_AUDIT.md` (this file)
- `docs/ARCHITECTURE.md`
- `docs/DEVELOPMENT_ROADMAP.md`

No business-logic or UI fixes were applied. Uncommitted user/worktree changes were preserved.
