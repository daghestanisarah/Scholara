import { COMPLEXITY_LABEL } from '@/lib/academics'
import { cn } from '@/lib/cn'
import type { Complexity } from '@/types'

const FILLED: Record<Complexity, number> = { low: 1, medium: 2, high: 3 }
/** Rising bar heights, like a signal meter. */
const BAR_HEIGHTS = ['h-1.5', 'h-2.5', 'h-3.5'] as const

export interface ComplexityMeterProps {
  complexity: Complexity
  className?: string
}

/**
 * Neutral complexity indicator (D-032): three small bars, 1/2/3 filled for Low/Medium/High, followed
 * by "Low/Medium/High complexity". Difficulty is information, not a warning, so it never uses status
 * colors. The bars are decorative; the text carries the meaning.
 */
export function ComplexityMeter({ complexity, className }: ComplexityMeterProps) {
  const label = `${COMPLEXITY_LABEL[complexity]} complexity`
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted', className)}>
      <span aria-hidden="true" className="flex h-3.5 items-end gap-0.5">
        {BAR_HEIGHTS.map((height, index) => (
          <span
            key={height}
            className={cn('w-1 rounded-sm', height, index < FILLED[complexity] ? 'bg-ink-muted' : 'bg-line-strong')}
          />
        ))}
      </span>
      <span>{label}</span>
    </span>
  )
}
