# Ulybka Kids — Development Roadmap

Based on the technical audit of 2026-12-01 (`docs/PROJECT_AUDIT.md`).  
This roadmap does **not** authorize implementing later stages in the same pass as the audit.

---

## 0. Current baseline (verified)

| Check | Status |
|---|---|
| TypeScript (`tsc -b`) | Pass |
| Oxlint | Pass (warnings remain) |
| Production build | Pass (large chunk / audio weight) |
| Unit tests | 64/64 pass |
| Native sync readiness | **Not ready** (assets + cordova stub missing; Mac JDK path) |
| Working tree | Dirty — preserve until owners commit intentionally |

---

## 1. Immediate hardening (next engineering stage)

Goal: make Web reliable and Android/iOS runnable on this Windows workspace **without** changing product economy rules.

1. **Native toolchain**
   - Remove or untrack `org.gradle.java.home` Mac path (`P0-04`).
   - Run `npm run build && npx cap sync` (`P0-02`, `P0-03`).
   - Decide production `appId` before any store listing (`P0-05`).
2. **Map retry**
   - Wire OSM remount/retry to the same control as MapGL (`P0-01`).
3. **Persistence safety**
   - Visible save failure; avoid silent full wipe without recovery (`P1-06`, `P1-07`).
4. **State apply consistency**
   - Persist mutated `ok: false` reward states; record map purchases in history (`P1-02`, `P1-03`).
5. **Pet tap mood**
   - Connect awake petting/tap to `tapPet` mood gain (`P1-01`).

Suggested commit theme after that stage:  
`fix: harden map retry, native sync prerequisites, and save/reward consistency`

---

## 2. Product integrity (demo vs real)

Keep clearly labeled **simulated** smile-pay until an **official** payment API is provided (project rule).

| Topic | Guidance |
|---|---|
| Home/Map approve-decline | Acceptable as demo; rate-limit farming (`P1-04`) before wider pilots |
| Verified visit | Add geofence / accuracy gate (`P1-05`) before calling it “check-in” |
| Biometrics | Do **not** force children into biometric enrollment |
| Real banking | Blocked until official API + server settlement |

---

## 3. UX / accessibility stage

- Modal focus trap + consistent `returnFocusRef` (`P1-08`, `P1-09`).
- Care buttons: `disabled` matches `aria-disabled` (`P1-10`).
- Optional map place list for keyboard / non-gesture access.
- Directions: Capacitor Browser (or system intent) instead of raw `_blank` (`P2-11`).

---

## 4. Cleanup and performance

- Remove dual achievement path / unused controller fields (`P2-02`).
- Delete dead map filters, CSS stubs, walk leftovers (`P2-03`).
- Debounce LocalStorage writes (`P2-04`).
- Code-split MapGL/Leaflet and compress/lazy-load music (`P2-07`).
- Resolve oxlint warnings (`P2-10`).

---

## 5. Platform & release readiness

| Track | Work |
|---|---|
| Android | Local JDK, `cap sync`, backup policy (`P2-08`), versionCode alignment (`P2-09`) |
| iOS | Sync public assets; Privacy Manifest / nutrition labels (`R-07`); device audio/map checks |
| Config | Document 2GIS key + Capacitor origin allowlist (`P1-11`, `R-01`) |
| QA matrix | Web Chrome, Android WebView, iOS WKWebView — map, geo, music, pay demo, care, tasks |

---

## 6. Suggested stage sequence

| Stage | Focus | Exit criteria |
|---|---|---|
| **A — Audit** (done) | Docs only | `PROJECT_AUDIT`, `ARCHITECTURE`, `ROADMAP` |
| **B — Native boot** | Sync + JDK + appId decision | `cap open` loads UI on device/emulator |
| **C — Defect P0/P1 core** | Map retry, save, rewards, pet tap | Tests + build green; defects closed |
| **D — A11y & map UX** | Focus trap, visit geofence, Browser link | Manual a11y checklist |
| **E — Cleanup** | Dead code, bundle size, lint warnings | Smaller main chunk; no unused exports |
| **F — Real payments (blocked)** | Official API integration | Server auth + settlement; no client-only money |

Do not start F without provided API credentials and product sign-off.

---

## 7. Testing expectations per stage

After each implementation stage (not this audit-only stage):

1. `npx tsc -b` or `npm run build` (includes `tsc -b`)
2. `npm run lint`
3. `npm run build`
4. `npm run test:run` (+ new tests for fixed reducers)
5. Device smoke when touching Capacitor/map/geo/audio
6. List changed files, residual limits, proposed commit title
7. **No push** / irreversible ops without explicit approval

---

## 8. Open product questions

1. Is Home smile-pay meant to stay infinitely farmable for playtests, or should daily caps land in stage C?
2. Final application id / bundle id for stores?
3. Is 2GIS mandatory on-device, or is OSM an accepted long-term fallback?
4. When (if ever) should toy ownership affect care outcomes?
5. Should `game/achievements.ts` be deleted in favor of `rewards/progress.ts` only?

---

## 9. Out of scope until requested

- Rewriting the app from scratch
- Replacing mascot, music, navigation structure
- Real bank / biometric payment rails
- Force-push, deleting user saves, or discarding the current dirty worktree
