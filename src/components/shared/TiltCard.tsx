'use client'
// Purpose: wraps a card so it tilts gently in 3D toward a mouse pointer, with a soft highlight in the
// Guild's colour. CSS transforms only (no WebGL). Flat on touch screens and when reduced motion is on.
import { useRef, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const MAX_TILT_DEG = 6

type TiltCardProps = { children: ReactNode; accentVar?: string; className?: string }

export function TiltCard({ children, accentVar = '--g-primary', className }: TiltCardProps) {
  const el = useRef<HTMLDivElement>(null)

  // Writes CSS variables straight to the element, so pointer moves never re-render React.
  const set = (rx: number, ry: number, x = 50, y = 50) => {
    el.current?.style.setProperty('--rx', `${rx}deg`)
    el.current?.style.setProperty('--ry', `${ry}deg`)
    el.current?.style.setProperty('--mx', `${x}%`)
    el.current?.style.setProperty('--my', `${y}%`)
  }

  return (
    <div
      ref={el}
      style={{ '--accent': `var(${accentVar})` } as CSSProperties}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        const box = e.currentTarget.getBoundingClientRect()
        const px = (e.clientX - box.left) / box.width
        const py = (e.clientY - box.top) / box.height
        set((0.5 - py) * 2 * MAX_TILT_DEG, (px - 0.5) * 2 * MAX_TILT_DEG, px * 100, py * 100)
      }}
      onPointerLeave={() => set(0, 0)}
      className={cn(
        'group/tilt relative h-full [perspective:900px]',
        className,
      )}
    >
      <div className="relative h-full transition-transform duration-200 ease-out motion-safe:pointer-fine:[transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] [transform-style:preserve-3d]">
        {children}
        {/* Highlight follows the pointer; it never blocks clicks. */}
        <div aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-200 motion-safe:pointer-fine:group-hover/tilt:opacity-100"
          style={{ background: 'radial-gradient(240px circle at var(--mx,50%) var(--my,50%), color-mix(in oklab, var(--accent) 22%, transparent), transparent 70%)' }}
        />
      </div>
    </div>
  )
}
