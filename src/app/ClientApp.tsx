'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { prototypeStore } from '../growsphere/store'

// GrowSphere reads window, so it renders in the browser only.
const App = dynamic(() => import('../growsphere/App'), { ssr: false })

export default function ClientApp() {
  const [ready, setReady] = useState(false)

  // Load the saved state from /api/state (data/db.json) before showing the app.
  useEffect(() => {
    prototypeStore
      .load()
      .catch(() => undefined) // API unreachable: start from the seeded demo data
      .finally(() => setReady(true))
  }, [])

  return ready ? <App /> : null
}
