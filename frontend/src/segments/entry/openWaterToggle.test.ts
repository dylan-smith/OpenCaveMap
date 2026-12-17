import { describe, expect, it } from 'vitest'
import { openWaterToggle } from './openWaterToggle'

describe('openWaterToggle', () => {
  it.each([
    ['not in open water', false, 'Mark as open water', true],
    ['in open water', true, 'Unmark as open water', false],
  ])('offers a station %s "%s", which sets %s', (_, from, text, openWater) => {
    expect(openWaterToggle(from)).toEqual({ text, openWater })
  })
})
