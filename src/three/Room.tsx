'use client'
// Purpose: one Guild room in the office: a low-poly box with a pitched roof in its category colour,
// a name label, a glow on hover or selection, and a fade-in when the room is newly approved.
import { useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import type { MeshStandardMaterial } from 'three'
import type { PlacedRoom } from './layoutRooms'

export const LABEL_FONT = '/fonts/Inter-Bold.woff'
const FADE_SECONDS = 1.2

type RoomProps = {
  room: PlacedRoom
  colour: string
  selected: boolean
  showLabel: boolean
  fadeIn: boolean
  onSelect: (guildId: string) => void
}

export function Room({ room, colour, selected, showLabel, fadeIn, onSelect }: RoomProps) {
  const [hovered, setHovered] = useState(false)
  const invalidate = useThree((s) => s.invalidate)
  const wall = useRef<MeshStandardMaterial>(null)
  const roof = useRef<MeshStandardMaterial>(null)
  const opacity = useRef(fadeIn ? 0 : 1)

  // Runs before each frame is drawn. The canvas draws on demand, so while fading
  // keep asking for the next frame until the room is opaque.
  useFrame((_, delta) => {
    if (opacity.current >= 1) return
    opacity.current = Math.min(1, opacity.current + delta / FADE_SECONDS)
    for (const m of [wall.current, roof.current]) if (m) m.opacity = opacity.current
    invalidate()
  })

  const glow = selected ? 0.55 : hovered ? 0.3 : 0.08

  return (
    <group
      position={room.position}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(room.guildId)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = ''
      }}
    >
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[1.6, 1, 1.6]} />
        <meshStandardMaterial ref={wall} color={colour} emissive={colour} emissiveIntensity={glow}
          flatShading roughness={0.6} transparent />
      </mesh>
      {/* Four-sided cone = pitched roof, the "low-poly" look without any model files. */}
      <mesh position={[0, 1.35, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.3, 0.7, 4]} />
        <meshStandardMaterial ref={roof} color="#2A3150" flatShading roughness={0.8} transparent />
      </mesh>
      {selected && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.25, 1.4, 32]} />
          <meshBasicMaterial color={colour} />
        </mesh>
      )}
      {showLabel && (
        <Billboard position={[0, 2.05, 0]}>
          <Text font={LABEL_FONT} fontSize={0.24} maxWidth={2.2} textAlign="center" anchorY="bottom"
            color="#F2F4FF" outlineWidth={0.015} outlineColor="#0B0F1A">
            {room.name}
          </Text>
        </Billboard>
      )}
    </group>
  )
}
