# Ulybka Kids — Test Plan

## Stack (compatible with current deps)

| Tool | Role | Version family |
|---|---|---|
| Vitest | Unit / integration | `^5.1.2` (already in project) |
| @vitest/coverage-v8 | Coverage | `^5.1.2` |
| React Testing Library | Component tests | `^16.3` + jsdom |
| Playwright | Web E2E | `^1.65` |

Other runtime deps are **not** upgraded solely for tests.

## Commands

```bash
npm run typecheck
npm run test          # Vitest watch
npm run test:run      # Vitest once
npm run test:coverage # Vitest + coverage (critical paths ≥80%)
npm run test:e2e      # Playwright (web)
```

## Unit scope

- Energy / need decay (`timeTick`)
- Sleep start / complete / interrupt
- Care (feed/wash/play/clean)
- Economy (bonuses, shop toy)
- XP / levels
- Education lessons (quiz + scenario)
- Rewards / achievements progress
- Wardrobe equip rules
- Bonus exchange
- Payment statuses + idempotent `transactionId`
- LocalStorage save / migrate / backup
- System clock rollback & sleep across “app close”

## Integration scope

- Lesson → reward (once)
- Payment → status → history
- Reward → wardrobe → Mig visual
- Bonuses → buy item
- Sleep → persist → reopen → energy restore

## E2E scope (web only)

1. First launch  
2. Onboarding  
3. Pet interaction  
4. Correct / incorrect task answer  
5–7. Demo pay approve / decline / cancel  
8. Achievements  
9. Wardrobe  
10. Reload persistence  

**Mocks:** geolocation stub, MapGL/WebGL disabled → list/OSM fallback.

## Out of scope (unless explicitly run)

- Native Android / iOS device or emulator suites  
- Real Sber / bank APIs  
- Real continuous GPS tracking  

## Coverage policy

Thresholds apply to critical business modules listed in `vite.config.ts` `test.coverage.include`.  
Do **not** weaken assertions or delete failing cases to inflate %.
