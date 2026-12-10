import { clampPercent } from '@/lib/academics'
import { cn } from '@/lib/cn'

export interface ProgressRingProps {
  /** 0–100 (values outside are clamped). */
  value: number
  className?: string
}

const RADIUS = 16
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * Small decorative progress ring (40px): navy arc on a `line-strong` track, starting at the top.
 * Always put the meaning in text next to it (e.g. "1 of 2 done"); the ring is hidden from screen readers.
 */
export function ProgressRing({ value, className }: ProgressRingProps) {
  const offset = CIRCUMFERENCE * (1 - clampPercent(value) / 100)
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={cn('size-10 shrink-0 -rotate-90', className)}>
      <circle cx="20" cy="20" r={RADIUS} fill="none" strokeWidth="4" className="stroke-line-strong" />
      <circle
        cx="20"
        cy="20"
        r={RADIUS}
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={offset}
        className={cn('stroke-primary-600 transition-[stroke-dashoffset] duration-300', value <= 0 && 'opacity-0')}
      />
    </svg>
  )
}
