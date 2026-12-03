import { timingSafeEqual } from 'node:crypto'

/** Constant-time string compare (length mismatch → false, without early string scan). */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  if (left.length !== right.length) {
    timingSafeEqual(left, left)
    return false
  }
  return timingSafeEqual(left, right)
}

/** Read a single string header; reject arrays (duplicate headers). */
export function singleHeader(
  value: string | string[] | undefined,
): string {
  if (typeof value !== 'string') return ''
  return value.trim()
}

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-site',
}
