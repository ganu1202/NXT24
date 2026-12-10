// Purpose: nav highlighting must match exactly one tab, including nested Guild pages.
import { describe, expect, it } from 'vitest'
import { isActivePath } from './isActivePath'

describe('isActivePath', () => {
  it('matches home only on "/"', () => {
    expect(isActivePath('/', '/')).toBe(true)
    expect(isActivePath('/discover', '/')).toBe(false)
  })

  it('matches nested pages but not look-alike prefixes', () => {
    expect(isActivePath('/requests/new', '/requests')).toBe(true)
    expect(isActivePath('/requests-old', '/requests')).toBe(false)
  })
})
