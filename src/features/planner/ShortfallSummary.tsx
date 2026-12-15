import { useId, useState } from 'react'
import { ChevronDown, ChevronUp, Info, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextLink } from '@/components/ui/TextLink'
import { cn } from '@/lib/cn'
import { SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'
import type { PlanFix, StudyPlan } from '@/types'

interface ShortfallSummaryProps {
  plan: StudyPlan
  /** Plans again with the fix (for this plan only). */
  onFix: (fix: PlanFix) => void
}

/**
 * What doesn't fit, as one calm block (D-045): "4 items need more time than fits (about 13 h)", the
 * fixes that would help (each with how much it covers), a link to the study preferences, and the
 * items behind "Show details". Neutral; amber only on the line of an item due within 2 days.
 */
export function ShortfallSummary({ plan, onFix }: ShortfallSummaryProps) {
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  if (plan.shortfalls.length === 0 || !plan.summary.shortfallText) return null

  return (
    <section aria-label="Not enough time" className="border-b border-line p-4">
      <div className="rounded-control bg-canvas p-3">
        <p className="flex items-start gap-2 text-sm text-ink">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-muted" />
          <span>
            {plan.summary.shortfallText}
            {plan.fixes.length > 0 && ' Scholara can use more of your free time.'}
          </span>
        </p>

        {plan.fixes.length > 0 && (
          <ul className="mt-3 space-y-2">
            {plan.fixes.map((fix) => (
              <li key={fix.kind} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Button size="sm" variant="secondary" onClick={() => onFix(fix)}>
                  {fix.label}
                </Button>
                <span className="text-xs text-ink-muted">{fix.text}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <TextLink to={settingsPath(SETTINGS_ANCHOR.study)}>Change study preferences</TextLink>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen((current) => !current)}
            className="inline-flex items-center gap-1 rounded-control text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            {open ? 'Hide details' : 'Show details'}
            {open ? <ChevronUp aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
          </button>
        </div>

        <ul id={detailsId} hidden={!open} className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
          {plan.shortfalls.map((shortfall) => (
            <li key={shortfall.targetKey} className={cn('flex items-start gap-2', shortfall.urgent ? 'text-warning' : 'text-ink-muted')}>
              {shortfall.urgent && <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
              <span className={cn(!shortfall.urgent && 'pl-6')}>
                {shortfall.text}
                {shortfall.urgent && <span className="sr-only"> (due within 2 days)</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
