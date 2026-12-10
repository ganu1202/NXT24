// Purpose: decides how much 3D a device gets. Pure rule + a small browser reader, so the rule is testable.
import { useEffect, useState } from 'react'

export type DeviceInfo = {
  width: number
  hardwareConcurrency: number
  /** GB; undefined where the browser does not expose it (Safari, Firefox). */
  deviceMemory?: number
  webgl: boolean
  reducedMotion: boolean
}

export type Quality = {
  isMobile: boolean
  maxDpr: number
  orbCount: number
  maxRooms: number
  labels: boolean
  /** Show the accessible list instead of a canvas. */
  useFallback: boolean
  /** False means 3D cannot run at all, so "Show 3D anyway" is not offered. */
  webgl: boolean
}

export function getQuality(d: DeviceInfo): Quality {
  const isMobile = d.width < 768
  const lowEnd = d.hardwareConcurrency <= 2 || (d.deviceMemory !== undefined && d.deviceMemory <= 2)
  return {
    isMobile,
    // Spec caps: 1.5 desktop, 1.25 phone; higher ratios cost a lot of GPU for little visible gain.
    maxDpr: isMobile ? 1.25 : 1.5,
    orbCount: isMobile ? 4 : 6,
    maxRooms: isMobile ? 24 : 60,
    labels: !lowEnd,
    useFallback: !d.webgl || d.reducedMotion || lowEnd,
    webgl: d.webgl,
  }
}

/** False while the tab is hidden, so canvases can stop rendering and save battery. */
export function usePageVisible() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return visible
}

/** Reads a colour token from tokens.css so 3D and CSS share one definition. Browser-only. */
export function cssColour(varName: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || '#7C8CFF'
}

/** Browser-only: gathers DeviceInfo. Call inside effects, never during server render. */
export function readDeviceInfo(): DeviceInfo {
  const nav = navigator as Navigator & { deviceMemory?: number }
  return {
    width: window.innerWidth,
    hardwareConcurrency: nav.hardwareConcurrency ?? 4,
    deviceMemory: nav.deviceMemory,
    webgl: hasWebGL(),
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}

/** Quality for this device; null during server render and the first client render (no canvas yet). */
export function useDeviceQuality(): Quality | null {
  const [quality, setQuality] = useState<Quality | null>(null)
  useEffect(() => {
    // Measured after mount: the server cannot know the device, and this keeps hydration consistent.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuality(getQuality(readDeviceInfo()))
  }, [])
  return quality
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}
