import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import { effectiveEstimate, formatEstimate, formatSessionLength, sessionSplit } from '@/lib/materialEstimate'
import { DURATION_OPTIONS } from '@/lib/sessions'
import type { StudyPlanInput } from '@/services/courseMaterialService'
import type { Complexity, CourseMaterial, Priority } from '@/types'

const LEVELS = ['low', 'medium', 'high'] as const
const DEFAULT_ESTIMATE = '60'
/** The select value for "follow the material's study estimate" (D-041). */
const FOLLOW_ESTIMATE = 'estimate'
/** 15 min to 6 h in 15-minute steps, then whole hours up to 40 h (a whole material can take long). */
const STUDY_TIME_OPTIONS = [
  ...DURATION_OPTIONS,
  ...Array.from({ length: 34 }, (_, index) => ({ value: String((index + 7) * 60), label: `${index + 7} h` })),
]

interface AddToPlannerModalProps {
  /** The material being planned; the dialog is open while it is set. */
  material: CourseMaterial | undefined
  /** Sessions already linked to it (removing it from the list doesn't touch them). */
  sessionCount: number
  onClose: () => void
  /** Saves the plan, or removes it with `null`. Should throw if saving fails. */
  onSubmit: (plan: StudyPlanInput | null) => Promise<void>
  /** The student's longest session (Settings), for the splitting suggestion. */
  maxSessionMinutes?: number
}

/**
 * Adds a material to the Study Planner's "To Schedule" list with an estimated duration and
 * optional priority/complexity, or edits/removes that. The material itself is not copied:
 * the planner reads this plan from the material and sessions link to the material.
 * Remount with `key` per material.
 */
export function AddToPlannerModal({ material, sessionCount, onClose, onSubmit, maxSessionMinutes }: AddToPlannerModalProps) {
  const formId = useId()
  const plan = material?.studyPlan
  const studyEstimate = material ? effectiveEstimate(material) : null
  const [estimate, setEstimate] = useState(
    plan?.estimatedMinutes !== undefined
      ? String(plan.estimatedMinutes)
      : studyEstimate
        ? FOLLOW_ESTIMATE
        : DEFAULT_ESTIMATE,
  )
  const [priority, setPriority] = useState<Priority | ''>(plan?.priority ?? '')
  const [complexity, setComplexity] = useState<Complexity | ''>(plan?.complexity ?? '')
  const [saving, setSaving] = useState<'save' | 'remove' | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  // A saved estimate that isn't on the 15-minute list still shows as an option
  const ownTime = plan?.estimatedMinutes
  const estimateOptions = [
    ...(studyEstimate
      ? [{ value: FOLLOW_ESTIMATE, label: `Same as the study estimate (${formatEstimate(studyEstimate.estimatedMinutes).short})` }]
      : []),
    ...(ownTime !== undefined && !STUDY_TIME_OPTIONS.some((option) => option.value === String(ownTime))
      ? [{ value: String(ownTime), label: `${ownTime} min` }]
      : []),
    ...STUDY_TIME_OPTIONS,
  ]
  const selectedMinutes = estimate === FOLLOW_ESTIMATE ? studyEstimate?.estimatedMinutes : Number(estimate)
  const split = selectedMinutes && maxSessionMinutes ? sessionSplit(selectedMinutes, maxSessionMinutes) : null

  const run = async (action: 'save' | 'remove') => {
    setSaving(action)
    setSaveError(null)
    try {
      await onSubmit(
        action === 'remove'
          ? null
          : {
              estimatedMinutes: estimate === FOLLOW_ESTIMATE ? undefined : Number(estimate),
              priority: priority || undefined,
              complexity: complexity || undefined,
            },
      )
    } catch {
      setSaveError(
        action === 'remove' ? 'It could not be removed. Please try again.' : 'It could not be added. Please try again.',
      )
      setSaving(null)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const minutes = Number(estimate)
    if (estimate !== FOLLOW_ESTIMATE && (!Number.isInteger(minutes) || minutes <= 0)) return // the select only offers valid values
    void run('save')
  }

  return (
    <Modal
      open={material !== undefined}
      onClose={onClose}
      title={plan ? 'Study Planner details' : 'Add to Study Planner'}
      description={
        <>
          <span className="font-medium text-ink">{material?.title}</span>{' '}
          {plan
            ? 'is on your To Schedule list.'
            : 'will be added to the To Schedule list in your Study Planner, ready to drag onto the calendar.'}
        </>
      }
      footer={
        <>
          {plan && (
            <Button
              variant="ghost"
              onClick={() => void run('remove')}
              loading={saving === 'remove'}
              disabled={saving === 'save'}
              className="sm:mr-auto"
            >
              Remove from To Schedule
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving !== null}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={saving === 'save'} disabled={saving === 'remove'}>
            {plan ? 'Save changes' : 'Add to Study Planner'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Study time"
          data-autofocus
          value={estimate}
          onChange={(event) => setEstimate(event.target.value)}
          hint={
            split
              ? `${split.text} (your longest session is ${formatSessionLength(maxSessionMinutes ?? 0)}). A new session for it starts at ${formatSessionLength(split.sessionMinutes)}; you can resize it.`
              : 'A new session for this material starts with this length (up to 2 h); you can resize it.'
          }
          required
        >
          {estimateOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Priority (optional)"
            value={priority}
            onChange={(event) => setPriority(event.target.value as Priority | '')}
          >
            <option value="">Not set</option>
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {COMPLEXITY_LABEL[level]}
              </option>
            ))}
          </Select>
          <Select
            label="Complexity (optional)"
            value={complexity}
            onChange={(event) => setComplexity(event.target.value as Complexity | '')}
          >
            <option value="">
              {studyEstimate ? `As estimated (${COMPLEXITY_LABEL[studyEstimate.complexity]})` : 'Not set'}
            </option>
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {COMPLEXITY_LABEL[level]}
              </option>
            ))}
          </Select>
        </div>
        {plan && sessionCount > 0 && (
          <p className="text-sm text-ink-muted">
            {sessionCount === 1 ? 'One study session is' : `${sessionCount} study sessions are`} already planned for it.
            Removing it from To Schedule keeps {sessionCount === 1 ? 'that session' : 'those sessions'}.
          </p>
        )}
        {saveError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {saveError}
          </p>
        )}
      </form>
    </Modal>
  )
}
