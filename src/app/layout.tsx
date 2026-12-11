import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../growsphere/index.css'
import '../growsphere/level3.css'
import '../growsphere/nova.css'
import '../growsphere/meeting/meeting.css'
import '../growsphere/guild-swipe.css'
import '../growsphere/tea/tea.css'
import '../growsphere/office3d/world.css'

export const metadata: Metadata = {
  title: 'GrowSphere',
  description:
    'A social engagement hub for DGS employees to discover Guilds, learning, events and colleagues, with AI-powered recommendations that make it easier to connect and grow.',
  robots: { index: false },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
