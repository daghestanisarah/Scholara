import { Fragment } from 'react'
import { LoaderCircle } from 'lucide-react'
import { ComplexityMeter } from '@/components/ui/ComplexityMeter'
import { effectiveEstimate, formatEstimate } from '@/lib/materialEstimate'
import type { CourseMaterial } from '@/types'

export interface StudyEstimateMetaProps {
  material: Pick<CourseMaterial, 'analysis' | 'estimateOverride'>
  /** True while the estimate is being made (after an upload or "Re-estimate"). */
  estimating?: boolean
}

/** "~2.5 h", read as "about 2 and a half hours" (the tilde alone would be read as "tilde"). */
export function EstimatedTime({ minutes, prefix = 'Study time' }: { minutes: number; prefix?: string }) {
  const text = formatEstimate(minutes)
  return (
    <span className="tabular-nums">
      <span aria-hidden="true">{text.short}</span>
      <span className="sr-only">
        {prefix} {text.spoken}
      </span>
    </span>
  )
}

/**
 * A material's study estimate for meta lines (D-041): neutral complexity meter, "~2.5 h",
 * "6 chapters" when there is more than one, and "Edited" when the student changed it. Items are separated by
 * decorative dots and are meant to sit inside a `flex flex-wrap gap-x-2` meta line.
 */
export function StudyEstimateMeta({ material, estimating = false }: StudyEstimateMetaProps) {
  if (estimating) {
    return (
      <span role="status" className="inline-flex items-center gap-1">
        <LoaderCircle aria-hidden="true" className="size-3 animate-spin" />
        Estimating study time…
      </span>
    )
  }
  const estimate = effectiveEstimate(material)
  if (!estimate) return <span>No estimate yet</span>

  const parts = [
    <ComplexityMeter key="complexity" complexity={estimate.complexity} />,
    <EstimatedTime key="time" minutes={estimate.estimatedMinutes} />,
    // One chapter adds nothing in a meta line (the details still show it)
    estimate.chapters !== undefined && estimate.chapters > 1 && <span key="chapters">{estimate.chapters} chapters</span>,
    estimate.edited && <span key="edited">Edited</span>,
  ].filter(Boolean)

  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true">·</span>}
          {part}
        </Fragment>
      ))}
    </>
  )
}
