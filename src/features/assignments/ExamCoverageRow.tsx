import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { coverageText, examCoverage, MAX_TEACHING_WEEK } from '@/lib/studyPlan'
import type { Exam, ExamCoverage } from '@/types'

interface ExamCoverageRowProps {
  exam: Exam
  /** First day of teaching week 1 (null while the student is loading). */
  weekOne: Date | null
  /** null = back to the default rule. Throws if saving fails. */
  onChange: (coverage: ExamCoverage | null) => Promise<void>
}

const WEEKS = Array.from({ length: MAX_TEACHING_WEEK }, (_, index) => index + 1)
/** The "to" Select's value for "up to the last week" (no `toWeek`). */
const LAST = 'last'

/**
 * "Covers" in an exam's details (D-044): the teaching weeks "Plan for me" prepares for, e.g.
 * "Weeks 1–11 (default) · Edit". Edit = from/to week, "All weeks", or "Reset to default".
 */
export function ExamCoverageRow({ exam, weekOne, onChange }: ExamCoverageRowProps) {
  const [editing, setEditing] = useState(false)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState<string>(LAST)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  if (!weekOne) return null
  const { coverage, isDefault } = examCoverage(exam, weekOne)

  const save = async (next: ExamCoverage | null) => {
    setBusy(true)
    setError(null)
    try {
      await onChange(next)
      setEditing(false)
    } catch {
      setError('The weeks could not be saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const startEdit = () => {
    setFrom(coverage.fromWeek)
    setTo(coverage.toWeek === undefined ? LAST : String(coverage.toWeek))
    setError(null)
    setEditing(true)
  }

  return (
    <div className="min-w-0 sm:col-span-2">
      <dt className="text-xs font-medium text-ink-muted" id={`${id}-label`}>
        Covers
      </dt>
      <dd className="mt-0.5 text-ink">
        {!editing ? (
          <span className="flex flex-wrap items-center gap-x-2">
            <span>
              {coverageText(coverage)}
              {isDefault && <span className="text-ink-muted"> (default)</span>}
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <button
              type="button"
              onClick={startEdit}
              aria-label={`Edit the weeks the ${exam.title.toLowerCase()} covers`}
              className="font-medium text-primary-600 underline-offset-2 hover:underline"
            >
              Edit
            </button>
          </span>
        ) : (
          <div role="group" aria-labelledby={`${id}-label`} className="mt-1 space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:w-fit">
              <Select
                label="From week"
                value={from}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setFrom(next)
                  if (to !== LAST && Number(to) < next) setTo(String(next))
                }}
                className="sm:w-36"
              >
                {WEEKS.map((week) => (
                  <option key={week} value={week}>
                    Week {week}
                  </option>
                ))}
              </Select>
              <Select label="To week" value={to} onChange={(event) => setTo(event.target.value)} className="sm:w-36">
                {WEEKS.filter((week) => week >= from).map((week) => (
                  <option key={week} value={week}>
                    Week {week}
                  </option>
                ))}
                <option value={LAST}>The last week</option>
              </Select>
            </div>
            <p className="text-xs text-ink-muted">“The last week” also includes materials without a week. Plan for me uses this the next time it runs.</p>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" loading={busy} onClick={() => void save(to === LAST ? { fromWeek: from } : { fromWeek: from, toWeek: Number(to) })}>
                Save
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void save({ fromWeek: 1 })}>
                All weeks
              </Button>
              {!isDefault && (
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => void save(null)}>
                  Reset to default
                </Button>
              )}
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </dd>
    </div>
  )
}
