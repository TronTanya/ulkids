import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

/**
 * Anonymous device tokens: `<deviceId>.<hmac>`. No accounts, no personal data —
 * the token only proves that this server issued the device id.
 */
export function newDeviceId(): string {
  return randomUUID()
}

function sign(deviceId: string, secret: string): string {
  return createHmac('sha256', secret).update(deviceId).digest('base64url')
}

export function issueToken(deviceId: string, secret: string): string {
  return `${deviceId}.${sign(deviceId, secret)}`
}

export function verifyToken(token: string, secret: string): string | null {
  const dot = token.lastIndexOf('.')
  if (dot <= 0) return null
  const deviceId = token.slice(0, dot)
  const given = Buffer.from(token.slice(dot + 1))
  const expected = Buffer.from(sign(deviceId, secret))
  if (given.length !== expected.length) return null
  return timingSafeEqual(given, expected) ? deviceId : null
}
