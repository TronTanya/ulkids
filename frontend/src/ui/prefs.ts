const ONBOARDING_KEY = 'ulybka.onboarding.done'
const REDUCE_MOTION_KEY = 'ulybka.prefs.reduceMotion'

export function loadOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveOnboardingDone(done: boolean): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, String(done))
  } catch {
    /* ignore quota */
  }
}

export function loadReduceMotion(): boolean {
  try {
    return localStorage.getItem(REDUCE_MOTION_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveReduceMotion(enabled: boolean): void {
  try {
    localStorage.setItem(REDUCE_MOTION_KEY, String(enabled))
  } catch {
    /* ignore */
  }
}

export function applyReduceMotionClass(enabled: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('reduce-motion', enabled)
}
