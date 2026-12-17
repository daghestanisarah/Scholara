import { useMemo, useState } from 'react'
import { Info, Sparkles } from 'lucide-react'
import { NoCoursesNote } from '@/components/course/NoCoursesNote'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { PlanHorizon, StudyPlan } from '@/types'
import { HORIZON_LABEL } from './suggestionText'

const HORIZONS: PlanHorizon[] = ['week', 'two_weeks', 'until_exams']
const HORIZON_OPTIONS = HORIZONS.map((value) => ({ value, label: HORIZON_LABEL[value] }))

interface PlanForMeModalProps {
  open: boolean
  /** False for a new account: there is nothing to plan for before the first course. */
  hasCourses: boolean
  onClose: () => void
  /** The plan for a horizon from the current data (null while loading). */
  preview: (horizon: PlanHorizon) => StudyPlan | null
  /** True while earlier suggestions are still being reviewed (they will be replaced). */
  reviewing: boolean
  onSuggest: (horizon: PlanHorizon) => void
}

/** "Plan for me" (D-043): pick how far ahead, see what it covers, then get suggestions to review. */
export function PlanForMeModal({ open, hasCourses, onClose, preview, reviewing, onSuggest }: PlanForMeModalProps) {
  const [horizon, setHorizon] = useState<PlanHorizon>('week')
  const plan = useMemo(() => (open ? preview(horizon) : null), [open, preview, horizon])
  const empty = !plan || plan.suggestions.length === 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Plan for me"
      description="Scholara suggests study sessions before your exams and deadlines. Nothing is added until you accept it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={Sparkles} disabled={empty} onClick={() => onSuggest(horizon)}>
            Suggest sessions
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SegmentedControl label="Plan ahead for" options={HORIZON_OPTIONS} value={horizon} onChange={setHorizon} fullWidth />
        <div className="rounded-control bg-canvas px-4 py-3" aria-live="polite">
          <p className="text-xs font-medium text-ink-muted">{HORIZON_LABEL[horizon]}</p>
          <p className="mt-0.5 font-medium text-ink" data-testid="plan-summary">
            {plan?.summary.text ?? 'Loading…'}
          </p>
          {plan?.summary.shortfallText && (
            <p className="mt-1 text-sm text-ink-muted">{plan.summary.shortfallText} The suggestions show how Scholara can make room.</p>
          )}
        </div>
        {!hasCourses && (
          <NoCoursesNote>Add your courses first, then their deadlines and exams. Scholara plans your study time around them.</NoCoursesNote>
        )}
        {plan?.summary.undatedText && (
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {plan.summary.undatedText}
          </p>
        )}
        <p className="text-sm text-ink-muted">
          It works around your classes, sessions and study preferences.
          {reviewing && ' Sessions you accepted stay; the suggestions you haven’t accepted are replaced.'}
        </p>
      </div>
    </Modal>
  )
}
