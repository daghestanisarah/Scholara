import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { LoaderCircle, Pencil, RefreshCw, RotateCcw } from 'lucide-react'
import { EstimatedTime } from '@/components/material/StudyEstimateMeta'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ComplexityMeter } from '@/components/ui/ComplexityMeter'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import { formatDate } from '@/lib/dates'
import { effectiveEstimate, formatEstimate } from '@/lib/materialEstimate'
import type { EstimateOverrideInput } from '@/services/courseMaterialService'
import type { CourseMaterial, EstimateConfidence, MaterialAnalysis } from '@/types'
import {
  MAX_ESTIMATE_HOURS,
  MIN_ESTIMATE_HOURS,
  estimateFormValues,
  overrideFromForm,
  validateEstimateForm,
  type EstimateFormErrors,
  type EstimateFormValues,
} from './estimateForm'
import type { EstimateState } from './useMaterialsData'

const LEVELS = ['low', 'medium', 'high'] as const
const CONFIDENCE_LABEL: Record<EstimateConfidence, string> = { high: 'High', medium: 'Medium', low: 'Low' }

interface StudyEstimateSectionProps {
  material: CourseMaterial
  state: EstimateState | undefined
  onReEstimate: () => void
  /** Saves the student's edit, or removes it with `null`. Should throw if saving fails. */
  onSaveOverride: (override: EstimateOverrideInput | null) => Promise<void>
}

/** "48 slides · 5 sections · 1 chapter" */
function lengthText(analysis: MaterialAnalysis, chapters: number | undefined): string | null {
  const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`
  const parts = [
    analysis.slides !== undefined && plural(analysis.slides, 'slide'),
    analysis.pages !== undefined && plural(analysis.pages, 'page'),
    chapters !== undefined && plural(chapters, 'chapter'),
    analysis.sections !== undefined && plural(analysis.sections, 'section'),
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : null
}

/**
 * The material's study estimate in its details (D-041): length, complexity, time, reasons and
 * confidence, who made it ("Estimated by AI (demo)" / "Edited by you"), and the actions
 * Re-estimate, Edit estimate (inline form) and Reset to estimate.
 */
export function StudyEstimateSection({ material, state, onReEstimate, onSaveOverride }: StudyEstimateSectionProps) {
  const formId = useId()
  const [values, setValues] = useState<EstimateFormValues | null>(null)
  const [errors, setErrors] = useState<EstimateFormErrors>({})
  const [saving, setSaving] = useState<'save' | 'reset' | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const estimate = effectiveEstimate(material)
  const running = state === 'running'
  const editing = values !== null
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const firstFieldRef = useRef<HTMLSelectElement>(null)
  const wasEditing = useRef(false)

  // Opening the form focuses its first field; closing it returns focus to "Edit estimate"
  useEffect(() => {
    if (editing) firstFieldRef.current?.focus()
    else if (wasEditing.current) editButtonRef.current?.focus()
    wasEditing.current = editing
  }, [editing])

  const save = async (override: EstimateOverrideInput | null, action: 'save' | 'reset') => {
    setSaving(action)
    setSaveError(null)
    try {
      await onSaveOverride(override)
      setValues(null)
    } catch {
      setSaveError('Your change could not be saved. Please try again.')
    }
    setSaving(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!values || !estimate) return
    const found = validateEstimateForm(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    void save(overrideFromForm(values, estimate.analysis), 'save')
  }

  let body: ReactNode
  if (running) {
    body = (
      <p role="status" className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        Estimating study time…
      </p>
    )
  } else if (!estimate) {
    body = (
      <p className="mt-1 text-sm text-ink-muted">
        {state === 'failed' ? 'The estimate could not be made. Try again.' : 'Not estimated yet.'}
      </p>
    )
  } else if (values) {
    body = (
      <form id={formId} noValidate onSubmit={handleSubmit} className="mt-3 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Select
            label="Complexity"
            ref={firstFieldRef}
            value={values.complexity}
            onChange={(event) => setValues({ ...values, complexity: event.target.value as EstimateFormValues['complexity'] })}
          >
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {COMPLEXITY_LABEL[level]}
              </option>
            ))}
          </Select>
          <Input
            label="Study time (hours)"
            type="number"
            inputMode="decimal"
            min={MIN_ESTIMATE_HOURS}
            max={MAX_ESTIMATE_HOURS}
            step={0.25}
            value={values.hours}
            error={errors.hours}
            onChange={(event) => setValues({ ...values, hours: event.target.value })}
          />
          <Input
            label="Chapters (optional)"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={values.chapters}
            error={errors.chapters}
            onChange={(event) => setValues({ ...values, chapters: event.target.value })}
          />
        </div>
        {saveError && (
          <p role="alert" className="text-sm text-danger">
            {saveError}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => setValues(null)} disabled={saving !== null}>
            Cancel
          </Button>
          <Button type="submit" size="sm" loading={saving === 'save'}>
            Save estimate
          </Button>
        </div>
      </form>
    )
  } else {
    const length = lengthText(estimate.analysis, estimate.chapters)
    const original = formatEstimate(estimate.analysis.estimatedMinutes)
    body = (
      <>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Study time</dt>
            <dd className="font-medium text-ink">
              <EstimatedTime minutes={estimate.estimatedMinutes} prefix="" />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Complexity</dt>
            <dd>
              <ComplexityMeter complexity={estimate.complexity} />
            </dd>
          </div>
          {length && (
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <dt className="text-xs text-ink-muted">Length</dt>
              <dd className="font-medium text-ink">{length}</dd>
            </div>
          )}
        </dl>
        {estimate.analysis.reasons.length > 0 && (
          <>
            <p className="mt-3 text-xs text-ink-muted">Why this estimate</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink">
              {estimate.analysis.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs text-ink-muted">
          Confidence: {CONFIDENCE_LABEL[estimate.analysis.confidence]} · Estimated {formatDate(estimate.analysis.analyzedAt)}
          {estimate.analysis.demo && ' · Demo: worked out from the length, course level and title, not read by AI'}
        </p>
        {estimate.edited && (
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-muted">
              Your edit is used. The estimate was {original.short.slice(1)}, {COMPLEXITY_LABEL[estimate.analysis.complexity].toLowerCase()} complexity
              {estimate.analysis.chapters !== undefined && `, ${estimate.analysis.chapters} ${estimate.analysis.chapters === 1 ? 'chapter' : 'chapters'}`}.
            </p>
            <Button variant="secondary" size="sm" icon={RotateCcw} loading={saving === 'reset'} onClick={() => void save(null, 'reset')} className="shrink-0">
              Reset to estimate
            </Button>
          </div>
        )}
        {saveError && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {saveError}
          </p>
        )}
      </>
    )
  }

  return (
    <section aria-labelledby="material-estimate-heading" className="rounded-control border border-line p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h3 id="material-estimate-heading" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
          Study estimate
          {estimate && !running && <Badge>{estimate.edited ? 'Edited by you' : estimate.analysis.demo ? 'Estimated by AI (demo)' : 'Estimated by AI'}</Badge>}
        </h3>
        {!values && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onReEstimate} disabled={running}>
              {estimate ? 'Re-estimate' : 'Estimate'}
            </Button>
            {estimate && !running && (
              <Button
                ref={editButtonRef}
                variant="secondary"
                size="sm"
                icon={Pencil}
                onClick={() => {
                  setErrors({})
                  setSaveError(null)
                  setValues(estimateFormValues(estimate))
                }}
              >
                Edit estimate
              </Button>
            )}
          </div>
        )}
      </div>
      {body}
    </section>
  )
}
