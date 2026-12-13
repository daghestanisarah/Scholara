import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/cn'

interface ShowClassesToggleProps {
  pressed: boolean
  onChange: (pressed: boolean) => void
}

/**
 * The planner's "Show classes" toggle (D-039). Same size as a small button; pressed looks like the
 * selected SegmentedControl option (primary-50 / primary-200 / primary-700), unpressed stays neutral.
 */
export function ShowClassesToggle({ pressed, onChange }: ShowClassesToggleProps) {
  const Icon = pressed ? Eye : EyeOff
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onChange(!pressed)}
      className={cn(
        'inline-flex h-8 items-center justify-center gap-1.5 rounded-control border px-3 text-xs font-medium whitespace-nowrap transition-colors',
        pressed
          ? 'border-primary-200 bg-primary-50 text-primary-700 hover:bg-primary-100'
          : 'border-line-strong bg-surface text-ink hover:bg-canvas',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      Show classes
    </button>
  )
}
