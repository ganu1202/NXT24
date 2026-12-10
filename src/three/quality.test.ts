// Purpose: phones get less 3D, and anyone without WebGL, with reduced motion or on a weak device gets the list.
import { describe, expect, it } from 'vitest'
import { getQuality, type DeviceInfo } from './quality'

const desktop: DeviceInfo = { width: 1280, hardwareConcurrency: 8, deviceMemory: 8, webgl: true, reducedMotion: false }

describe('getQuality', () => {
  it('caps pixel ratio at 1.5 on desktop and 1.25 on phones', () => {
    expect(getQuality(desktop).maxDpr).toBe(1.5)
    expect(getQuality({ ...desktop, width: 390 }).maxDpr).toBe(1.25)
  })

  it('uses fewer objects on phones', () => {
    expect(getQuality({ ...desktop, width: 360 }).orbCount).toBeLessThan(getQuality(desktop).orbCount)
  })

  it('falls back to the list without WebGL, with reduced motion, or on a low-end device', () => {
    expect(getQuality({ ...desktop, webgl: false }).useFallback).toBe(true)
    expect(getQuality({ ...desktop, reducedMotion: true }).useFallback).toBe(true)
    expect(getQuality({ ...desktop, hardwareConcurrency: 2 }).useFallback).toBe(true)
    expect(getQuality(desktop).useFallback).toBe(false)
  })
})
