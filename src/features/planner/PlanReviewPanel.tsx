import { Check, Info, Sparkles, TriangleAlert, X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { pluralize } from '@/lib/academics'
import { COURSE_ACCENT } from '@/lib/courseAccent'
import type { CourseLookup } from '@/lib/courses'
import { cn } from '@/lib/cn'
import { formatEstimate } from '@/lib/materialEstimate'
import type { StudyPlan, SuggestedSession } from '@/types'
import { HORIZON_LABEL, suggestionLabel, suggestionTime, targetDateText } from './suggestionText'

export const PLAN_REVIEW_HEADING_ID = 'plan-review'

interface PlanReviewPanelProps {
  plan: StudyPlan
  /** Suggestions not accepted or skipped yet, in time order. */
  pending: SuggestedSession[]
  courses: CourseLookup
  onAccept: (suggestion: SuggestedSession) => void
  onSkip: (suggestion: SuggestedSession) => void
  onAcceptAll: () => void
  /** Drops the remaining suggestions and ends the review. */
  onClose: () => void
}

const minutesOf = (s: SuggestedSession) => (new Date(s.end).getTime() - new Date(s.start).getTime()) / 60_000

/**
 * The suggestions to review (D-043), beside the calendar: shortfalls first, then one group per exam,
 * assignment or project with each session's reason and Accept / Skip. Neutral colours; amber only for
 * a shortfall whose deadline is within 2 days.
 */
export function PlanReviewPanel({ plan, pending, courses, onAccept, onSkip, onAcceptAll, onClose }: PlanReviewPanelProps) {
  const groups = plan.targets
    .map((target) => ({ target, items: pending.filter((s) => s.targetKey === target.key) }))
    .filter((group) => group.items.length > 0)
  const totalMinutes = pending.reduce((sum, s) => sum + minutesOf(s), 0)

  return (
    <Card padding="none" className="flex flex-col">
      <div className="border-b border-line p-4">
        <h2 id={PLAN_REVIEW_HEADING_ID} tabIndex={-1} className="flex items-center gap-2 text-h3 text-ink outline-none">
          <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary-600" />
          Suggested by Scholara
        </h2>
        <p className="mt-0.5 text-sm text-ink-muted" aria-live="polite">
          {HORIZON_LABEL[plan.horizon]}
          {pending.length > 0 && ` · ${pluralize(pending.length, 'session')} · ${formatEstimate(totalMinutes).short.slice(1)}`}
        </p>
        {pending.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" icon={Check} onClick={onAcceptAll}>
              Accept all
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose}>
              Discard suggestions
            </Button>
          </div>
        )}
      </div>

      {plan.shortfalls.length > 0 && (
        <ul className="space-y-2 border-b border-line p-4" aria-label="Not enough time">
          {plan.shortfalls.map((shortfall) => (
            <li
              key={shortfall.targetKey}
              className={cn(
                'flex items-start gap-2 rounded-control px-3 py-2 text-sm',
                shortfall.urgent ? 'bg-warning-soft text-warning' : 'bg-canvas text-ink-muted',
              )}
            >
              {shortfall.urgent ? (
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              ) : (
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              )}
              <span>{shortfall.text}</span>
            </li>
          ))}
        </ul>
      )}

      {pending.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={Check}
            title="All suggestions reviewed"
            description="Accepted sessions are in your plan. Run Plan for me again any time."
            className="py-4"
          />
          <div className="flex justify-center">
            <Button size="sm" variant="secondary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 dock:max-h-160 dock:overflow-y-auto">
          {groups.map(({ target, items }) => {
            const course = courses.get(target.courseId)
            return (
              <section key={target.key} aria-label={target.label} className="border-b border-line p-4 last:border-b-0">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', course ? COURSE_ACCENT[course.color].line : 'bg-line-strong')} />
                  <span className="min-w-0">{target.label}</span>
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted">{targetDateText(target)}</p>
                <ul className="mt-3 space-y-3">
                  {items.map((suggestion) => (
                    <li key={suggestion.id}>
                      <SuggestionItem
                        suggestion={suggestion}
                        code={course?.code ?? 'Course'}
                        onAccept={onAccept}
                        onSkip={onSkip}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </Card>
  )
}

interface SuggestionItemProps {
  suggestion: SuggestedSession
  code: string
  onAccept: (suggestion: SuggestedSession) => void
  onSkip: (suggestion: SuggestedSession) => void
  className?: string
}

/** One suggestion with its reason and Accept / Skip (the review list and the phone agenda). */
export function SuggestionItem({ suggestion, code, onAccept, onSkip, className }: SuggestionItemProps) {
  const label = suggestionLabel(suggestion, code)
  return (
    <article
      aria-label={label}
      data-suggestion-id={suggestion.id}
      tabIndex={-1}
      className={cn('rounded-control border border-dashed border-primary-400 bg-surface p-3 outline-none focus:ring-2 focus:ring-primary-500', className)}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
        <span>{suggestionTime(suggestion)}</span>
        {suggestion.longerDay && <Badge>Longer day</Badge>}
      </p>
      <p className="mt-1 text-sm font-medium text-ink">{suggestion.title}</p>
      <p className="mt-1 text-xs text-ink-muted">{suggestion.reason}</p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="secondary" icon={Check} aria-label={`Accept: ${label}`} onClick={() => onAccept(suggestion)}>
          Accept
        </Button>
        <Button size="sm" variant="ghost" icon={X} aria-label={`Skip: ${label}`} onClick={() => onSkip(suggestion)}>
          Skip
        </Button>
      </div>
    </article>
  )
}
