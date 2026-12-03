import { describe, expect, it } from 'vitest'
import { isInsideYakutia } from './config'

describe('isInsideYakutia', () => {
  it('accepts Yakutsk and rejects far cities', () => {
    expect(isInsideYakutia(129.73, 62.03)).toBe(true)
    expect(isInsideYakutia(37.62, 55.75)).toBe(false)
  })
})
