import { describe, expect, it } from 'vitest'
import { IDLE_ACTIVITY } from './petActivity'
import {
  listMissingOutfitStateArt,
  migOutfitFront,
  resolveMigAnimState,
  resolveMigPose,
  resolveMigSrc,
  resolveMigVisual,
  type MigOutfitId,
} from './migMascot'

const OUTFITS: MigOutfitId[] = ['hoodie', 'school', 'doctor', 'street']

describe('resolveMigAnimState', () => {
  it('maps sleeping separately from sad', () => {
    expect(
      resolveMigAnimState({
        outfit: 'school',
        activity: { kind: 'sleeping' },
        sleeping: true,
        lowNeeds: true,
      }),
    ).toBe('sleeping')
  })

  it('maps care activities to dedicated states', () => {
    expect(
      resolveMigAnimState({
        outfit: 'hoodie',
        activity: { kind: 'feeding', phase: 'eat' },
      }),
    ).toBe('feeding')
    expect(
      resolveMigAnimState({
        outfit: 'hoodie',
        activity: { kind: 'washing', progress: 0.4 },
        washPose: 'scrub',
      }),
    ).toBe('washing')
    expect(
      resolveMigAnimState({
        outfit: 'hoodie',
        activity: { kind: 'playing', phase: 'roll' },
      }),
    ).toBe('playing')
    expect(
      resolveMigAnimState({
        outfit: 'hoodie',
        activity: { kind: 'cleaning', phase: 'tidy', collected: 1 },
      }),
    ).toBe('cleaning')
    expect(
      resolveMigAnimState({
        outfit: 'hoodie',
        activity: { kind: 'petting' },
      }),
    ).toBe('petting')
  })
})

describe('outfit lock across emotions', () => {
  it('never returns hoodie sad art for other outfits', () => {
    const hoodieSad = resolveMigSrc({
      outfit: 'hoodie',
      activity: IDLE_ACTIVITY,
      lowNeeds: true,
    })
    for (const outfit of ['school', 'doctor', 'street'] as MigOutfitId[]) {
      const src = resolveMigSrc({
        outfit,
        activity: IDLE_ACTIVITY,
        lowNeeds: true,
      })
      expect(src).not.toBe(hoodieSad)
      expect(src).toBe(migOutfitFront(outfit))
    }
  })

  it('keeps sleeping on the same outfit front (no costume swap)', () => {
    for (const outfit of OUTFITS) {
      const visual = resolveMigVisual({
        outfit,
        activity: { kind: 'sleeping' },
        sleeping: true,
      })
      expect(visual.outfit).toBe(outfit)
      expect(visual.state).toBe('sleeping')
      expect(visual.src).toBe(migOutfitFront(outfit))
      expect(visual.cssMotion).toBe(true)
    }
  })

  it('keeps feeding/washing/playing on the same outfit', () => {
    for (const outfit of OUTFITS) {
      for (const activity of [
        { kind: 'feeding' as const, phase: 'eat' as const },
        { kind: 'washing' as const, progress: 0.5 },
        { kind: 'playing' as const, phase: 'roll' as const },
      ]) {
        const visual = resolveMigVisual({ outfit, activity })
        expect(visual.outfit).toBe(outfit)
        // Non-hoodie falls back to front of THAT outfit
        if (outfit !== 'hoodie') {
          expect(visual.src).toBe(migOutfitFront(outfit))
        }
      }
    }
  })

  it('exposes future sheet/layers hooks as null for now', () => {
    const visual = resolveMigVisual({
      outfit: 'hoodie',
      activity: IDLE_ACTIVITY,
    })
    expect(visual.sheet).toBeNull()
    expect(visual.layers).toBeNull()
  })

  it('does not report sleeping as legacy sad pose', () => {
    expect(
      resolveMigPose({
        outfit: 'doctor',
        activity: { kind: 'sleeping' },
        sleeping: true,
      }),
    ).toBe('sleeping')
  })
})

describe('missing art inventory', () => {
  it('lists gaps without inventing frames', () => {
    const missing = listMissingOutfitStateArt()
    expect(missing.some((m) => m.outfit === 'school' && m.state === 'sad')).toBe(
      true,
    )
    expect(
      missing.some((m) => m.outfit === 'hoodie' && m.state === 'happy'),
    ).toBe(false)
  })
})
