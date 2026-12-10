// Purpose: times must always carry a zone label and be converted into the viewer's zone.
import { describe, expect, it } from 'vitest'
import { formatTime } from './formatTime'

describe('formatTime', () => {
  it('converts to the given zone and labels it', () => {
    const text = formatTime('2026-12-12T11:30:00Z', 'UTC')
    expect(text).toContain('11:30')
    expect(text).toContain('UTC')
  })

  it('shifts the clock for another zone', () => {
    expect(formatTime('2026-12-12T11:30:00Z', 'Asia/Kolkata')).toContain('17:00')
  })
})
