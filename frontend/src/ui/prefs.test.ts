import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyReduceMotionClass,
  loadOnboardingDone,
  loadReduceMotion,
  saveOnboardingDone,
  saveReduceMotion,
} from './prefs'

afterEach(() => {
  vi.unstubAllGlobals()
})

function mockStorage(seed: Record<string, string> = {}) {
  const store = { ...seed }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
  })
  return store
}

describe('ui prefs', () => {
  it('persists onboarding completion', () => {
    mockStorage()
    expect(loadOnboardingDone()).toBe(false)
    saveOnboardingDone(true)
    expect(loadOnboardingDone()).toBe(true)
  })

  it('persists reduce-motion preference', () => {
    mockStorage()
    expect(loadReduceMotion()).toBe(false)
    saveReduceMotion(true)
    expect(loadReduceMotion()).toBe(true)
  })

  it('applyReduceMotionClass is safe without document', () => {
    expect(() => applyReduceMotionClass(true)).not.toThrow()
  })

  it('toggles reduce-motion class when document exists', () => {
    const classList = {
      toggle: vi.fn(),
    }
    vi.stubGlobal('document', {
      documentElement: { classList },
    })
    applyReduceMotionClass(true)
    expect(classList.toggle).toHaveBeenCalledWith('reduce-motion', true)
  })

  it('returns false when localStorage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => undefined,
    })
    expect(loadOnboardingDone()).toBe(false)
    expect(loadReduceMotion()).toBe(false)
    expect(() => saveOnboardingDone(true)).not.toThrow()
    expect(() => saveReduceMotion(true)).not.toThrow()
  })
})
