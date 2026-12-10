// Purpose: the office falls back to an ordered list when 3D should not run, and Join there behaves like Discover.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { listAllMemberships } from '@/api/client'
import { resetDb } from '@/api/mockDb'
import { categories } from '@/config'
import { useSession } from '@/session/sessionStore'
import type { Quality } from '@/three/quality'
import { OfficePage } from './OfficePage'

const device = vi.hoisted(() => ({ quality: null as Quality | null }))
vi.mock('@/three/quality', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/three/quality')>()),
  useDeviceQuality: () => device.quality,
}))

const reducedMotion: Quality = { isMobile: false, maxDpr: 1.5, orbCount: 6, maxRooms: 60, labels: true, useFallback: true, webgl: true }

function renderOffice() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <OfficePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetDb()
  useSession.setState({ workMode: 'remote', role: 'member' })
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })))
})

describe('OfficePage', () => {
  it('shows the list, in category row order, when reduced motion is on, and offers 3D anyway', async () => {
    device.quality = reducedMotion
    renderOffice()
    const headings = await screen.findAllByRole('heading', { level: 2 })
    expect(headings.map((h) => h.textContent)).toEqual(categories.map((c) => c.label))
    expect(screen.getByText(/reduced motion is on/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show 3D/ })).toBeInTheDocument()
  })

  it('does not offer 3D when the device has no WebGL', async () => {
    device.quality = { ...reducedMotion, webgl: false }
    renderOffice()
    expect(await screen.findByText(/cannot show 3D/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Show 3D/ })).not.toBeInTheDocument()
  })

  it('joins a Guild from the office exactly once', async () => {
    const user = userEvent.setup()
    device.quality = reducedMotion
    renderOffice()
    const tech = (await screen.findByRole('heading', { name: 'Technology & Engineering' })).closest('section')!
    await user.click(await within(tech).findByRole('button', { name: 'Join Cybersecurity Guild' }))
    await within(tech).findByRole('button', { name: 'Leave Cybersecurity Guild' })

    const mine = (await listAllMemberships()).filter((m) => m.employeeId === 'emp-remote-member' && m.guildId === 'guild-cyber')
    expect(mine).toHaveLength(1)
  })
})
