'use client'
// Purpose: the 3D office canvas: floor, six category rows, Guild rooms, lights and orbit controls.
// Draws only when something changes, stops while the tab is hidden, and caps pixel ratio per device.
import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { TOUCH } from 'three'
import type { Guild } from '@/api/types'
import { layoutRooms } from './layoutRooms'
import { cssColour, usePageVisible, type Quality } from './quality'
import { LABEL_FONT, Room } from './Room'

type OfficeSceneProps = {
  guilds: Guild[]
  quality: Quality
  selectedId?: string
  onSelect: (guildId: string) => void
}

export function OfficeScene({ guilds, quality, selectedId, onSelect }: OfficeSceneProps) {
  const visible = usePageVisible()
  const layout = useMemo(() => layoutRooms(guilds), [guilds])
  // Rooms present when the office opened appear at once; rooms approved while it is open fade in.
  const [initialIds] = useState(() => new Set(guilds.map((g) => g.id)))
  const colours = useMemo(() => new Map(layout.rows.map((r) => [r.colorVar, cssColour(r.colorVar)])), [layout])

  const centre: [number, number, number] = [layout.width / 2, 0, layout.depth / 2]
  const span = Math.max(layout.width, layout.depth)
  const distance = (quality.isMobile ? 1.6 : 1.1) * span + 6

  return (
    <Canvas
      dpr={[1, quality.maxDpr]}
      frameloop={visible ? 'demand' : 'never'}
      camera={{ position: [centre[0] - distance * 0.35, distance * 0.7, centre[2] + distance * 0.75], fov: 45 }}
      gl={{ antialias: !quality.isMobile, powerPreference: 'low-power' }}
      onPointerMissed={() => document.body.style.removeProperty('cursor')}
      // touch-action none: gestures go to the 3D controls; this page has no scroll to trap.
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={['#0B0F1A']} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[8, 14, 6]} intensity={1.3} />
      <hemisphereLight args={['#9AA8FF', '#141A2E', 0.35]} />

      <mesh position={[centre[0], -0.01, centre[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[layout.width + 8, layout.depth + 6]} />
        <meshStandardMaterial color="#141A2E" roughness={1} />
      </mesh>

      {layout.rows.map((row) => (
        <group key={row.label}>
          {/* A thin coloured strip marks each category row. */}
          <mesh position={[centre[0], 0.005, row.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[layout.width + 4, 2.2]} />
            <meshStandardMaterial color={colours.get(row.colorVar)} transparent opacity={0.12} />
          </mesh>
          {quality.labels && (
            <Text font={LABEL_FONT} position={[-0.8, 0.02, row.z + 1.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.28}
              anchorX="left" anchorY="middle" color={colours.get(row.colorVar)}>
              {row.label}
            </Text>
          )}
        </group>
      ))}

      {layout.rooms.map((room) => (
        <Room key={room.guildId} room={room} colour={colours.get(room.colorVar) ?? '#7C8CFF'} selected={room.guildId === selectedId}
          showLabel={quality.labels} fadeIn={!initialIds.has(room.guildId)} onSelect={onSelect} />
      ))}

      <OrbitControls
        makeDefault
        target={centre}
        enablePan={false}
        enableDamping
        minDistance={6}
        maxDistance={distance * 1.6}
        minPolarAngle={0.35}
        maxPolarAngle={1.25}
        // One finger rotates, two fingers pinch-zoom (pan is off, so the office cannot be lost).
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      />
    </Canvas>
  )
}
