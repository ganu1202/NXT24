// Purpose: pure office layout: one row per category in the fixed config order; inside a row, rooms
// sit in append order. Positions start from a fixed left edge, so adding a room never moves another.
import { categories } from '@/config'
import type { Guild } from '@/api/types'

export const ROOM_SPACING = 2.4
export const ROW_SPACING = 3

export type PlacedRoom = {
  guildId: string
  name: string
  category: Guild['category']
  colorVar: string
  row: number
  col: number
  position: [x: number, y: number, z: number]
}

export type OfficeLayout = { rooms: PlacedRoom[]; rows: { label: string; colorVar: string; z: number }[]; width: number; depth: number }

function byAppendOrder(a: Guild, b: Guild) {
  return a.order - b.order || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
}

export function layoutRooms(guilds: Guild[]): OfficeLayout {
  const rooms: PlacedRoom[] = []
  let widest = 1
  categories.forEach((category, row) => {
    const inRow = guilds.filter((g) => g.category === category.id).sort(byAppendOrder)
    widest = Math.max(widest, inRow.length)
    inRow.forEach((g, col) => {
      rooms.push({
        guildId: g.id,
        name: g.name,
        category: g.category,
        colorVar: category.colorVar,
        row,
        col,
        position: [col * ROOM_SPACING, 0, row * ROW_SPACING],
      })
    })
  })
  return {
    rooms,
    rows: categories.map((c, row) => ({ label: c.label, colorVar: c.colorVar, z: row * ROW_SPACING })),
    width: (widest - 1) * ROOM_SPACING,
    depth: (categories.length - 1) * ROW_SPACING,
  }
}
