'use client'
// Purpose: light decorative 3D on Home: one floating low-poly orb per Guild category. It takes no
// input (pointer-events: none) so it can never trap page scroll on phones.
import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Float } from '@react-three/drei'
import { categories } from '@/config'

type HeroSceneProps = { orbCount: number; maxDpr: number }

/** Reads category colours from tokens.css so 3D and CSS share one definition. */
function useCategoryColours(count: number) {
  return useMemo(() => {
    const styles = getComputedStyle(document.documentElement)
    return categories.slice(0, count).map((c) => styles.getPropertyValue(c.colorVar).trim() || '#7C8CFF')
  }, [count])
}

/** Stops rendering while the tab is hidden to save battery. */
function usePageVisible() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return visible
}

export function HeroScene({ orbCount, maxDpr }: HeroSceneProps) {
  const colours = useCategoryColours(orbCount)
  const visible = usePageVisible()

  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, maxDpr]}
      frameloop={visible ? 'always' : 'never'}
      camera={{ position: [0, 0, 7], fov: 45 }}
      gl={{ antialias: true, powerPreference: 'low-power' }}
      style={{ pointerEvents: 'none' }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={1.2} />
      {colours.map((colour, i) => {
        // Spread orbs on a gentle arc behind the hero text.
        const angle = (i / Math.max(colours.length - 1, 1)) * Math.PI - Math.PI / 2
        return (
          <Float key={colour + i} speed={1.2 + i * 0.15} rotationIntensity={0.6} floatIntensity={1.2}>
            <mesh position={[Math.sin(angle) * 3.2, Math.cos(angle) * 1.1 - 0.2, -i * 0.3]}>
              <icosahedronGeometry args={[0.55, 0]} />
              <meshStandardMaterial color={colour} flatShading roughness={0.45} />
            </mesh>
          </Float>
        )
      })}
    </Canvas>
  )
}
