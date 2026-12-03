/**
 * Demo Mode gates free bonus top-ups and simulated payment currency rewards.
 * Enable with Vite env: VITE_DEMO_MODE=true
 */
export function isDemoMode(): boolean {
  const flag = (import.meta.env.VITE_DEMO_MODE ?? '').trim().toLowerCase()
  return flag === '1' || flag === 'true' || flag === 'yes'
}
