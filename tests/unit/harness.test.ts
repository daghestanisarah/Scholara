import { describe, expect, it } from 'vitest'
import { NOW } from '../now'

describe('harness', () => {
  it('freezes Date at NOW in Amman time', () => {
    expect(new Date().getTime()).toBe(NOW.getTime())
    expect(new Date().getHours()).toBe(9)
  })
})
