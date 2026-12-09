import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { PACE_STATUS_LABEL, PACE_STATUS_TONE, type PaceStatus } from '@/lib/coursePace'

/**
 * A course's weekly pace, shown the same way on the Overview, My Courses and Course Details (D-032):
 * "On track" as quiet muted text, "Needs time" as a neutral badge, "Start today" as a warning badge.
 */
export function PaceStatusTag({ status, className }: { status: PaceStatus; className?: string }) {
  const tone = PACE_STATUS_TONE[status]
  if (tone === 'text') {
    return <span className={cn('text-xs font-medium text-ink-muted', className)}>{PACE_STATUS_LABEL[status]}</span>
  }
  return (
    <Badge tone={tone} className={className}>
      {PACE_STATUS_LABEL[status]}
    </Badge>
  )
}
