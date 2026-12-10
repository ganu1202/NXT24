// Purpose: fail the build if any token pair misses WCAG 2.2 AA (text >= 4.5:1, borders/icons >= 3:1).
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
const tokens = Object.fromEntries(
  [...css.matchAll(/--g-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]),
)

function luminance(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const backgrounds = ['bg', 'surface', 'elevated']
const textColours = [
  'text', 'muted', 'primary', 'secondary', 'reward', 'success', 'danger',
  'guild-tech', 'guild-professional', 'guild-sports', 'guild-creative', 'guild-gaming', 'guild-impact',
]
// Non-text UI parts: input/card borders and the focus ring.
const uiColours = ['input-border', 'primary']

const checks = [
  ...textColours.flatMap((fg) => backgrounds.map((bg) => ({ fg, bg, min: 4.5 }))),
  ...uiColours.flatMap((fg) => backgrounds.map((bg) => ({ fg, bg, min: 3 }))),
  { fg: 'on-primary', bg: 'primary', min: 4.5 },
]

let failures = 0
for (const { fg, bg, min } of checks) {
  if (!tokens[fg] || !tokens[bg]) {
    console.error(`MISSING token: ${tokens[fg] ? bg : fg}`)
    failures++
    continue
  }
  const value = ratio(tokens[fg], tokens[bg])
  const ok = value >= min
  if (!ok) failures++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${fg.padEnd(20)} on ${bg.padEnd(9)} ${value.toFixed(2)}:1 (min ${min})`)
}

console.log(failures ? `\n${failures} contrast failure(s)` : `\nAll ${checks.length} pairs pass.`)
process.exit(failures ? 1 : 0)
