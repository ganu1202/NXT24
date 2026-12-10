import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../growsphere/index.css'
import '../growsphere/level3.css'
import '../growsphere/nova.css'
import '../growsphere/meeting/meeting.css'

export const metadata: Metadata = {
  title: 'GrowSphere',
  icons: { icon: '/favicon.png' },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
