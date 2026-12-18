import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, CircleCheck, Circle, FileUp, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { buttonClasses } from '@/components/ui/buttonClasses'
import { cn } from '@/lib/cn'
import { ADD_COURSE_PATH, PLAN_FOR_ME_PATH, ROUTES, SETTINGS_ANCHOR, settingsPath } from '@/routes/paths'
import type { SetupStepKey } from './overviewSelectors'

interface SetupSemesterCardProps {
  /** Which steps are done (`selectSetupSteps`). */
  steps: Record<SetupStepKey, boolean>
  /** "Looks good" on the study preferences step. Throws if saving fails. */
  onPreferencesChecked: () => Promise<void>
  /** Throws if saving fails. */
  onHide: () => Promise<void>
  className?: string
}

const STEP_ORDER: SetupStepKey[] = ['courses', 'calendar', 'materials', 'preferences', 'plan']

/**
 * "Set up your semester" (D-037, a checklist since D-046; courses since D-059): five steps that get "Plan for me" ready.
 * Shown on the Overview until every step is done, or until the student chooses "Hide". Neutral styling.
 */
export function SetupSemesterCard({ steps, onPreferencesChecked, onHide, className }: SetupSemesterCardProps) {
  const [busy, setBusy] = useState<'preferences' | 'hide' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const doneCount = STEP_ORDER.filter((key) => steps[key]).length

  const run = async (kind: 'preferences' | 'hide', action: () => Promise<void>) => {
    setBusy(kind)
    setError(null)
    try {
      await action()
    } catch {
      setError('That could not be saved. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const actions: Record<SetupStepKey, ReactNode> = {
    courses: (
      <Link to={ADD_COURSE_PATH} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
        <Plus aria-hidden="true" className="size-4" />
        Add course
      </Link>
    ),
    calendar: (
      <>
        <Link to={ROUTES.CALENDAR_IMPORT} state={{ from: ROUTES.OVERVIEW }} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
          <FileUp aria-hidden="true" className="size-4" />
          Upload semester calendar
        </Link>
        <Link to={ROUTES.CALENDAR_DATES} state={{ from: ROUTES.OVERVIEW }} className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
          Enter dates
        </Link>
      </>
    ),
    materials: (
      <Link to={ROUTES.MATERIALS} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
        Open Study Materials
      </Link>
    ),
    preferences: (
      <>
        <Button size="sm" variant="secondary" icon={Check} loading={busy === 'preferences'} onClick={() => void run('preferences', onPreferencesChecked)}>
          Looks good
        </Button>
        <Link to={settingsPath(SETTINGS_ANCHOR.study)} className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
          Review preferences
        </Link>
      </>
    ),
    plan: (
      <Link to={PLAN_FOR_ME_PATH} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
        <Sparkles aria-hidden="true" className="size-4" />
        Plan for me
      </Link>
    ),
  }

  const text: Record<SetupStepKey, { title: string; hint: string }> = {
    courses: {
      title: 'Add your courses',
      hint: 'The courses you take this semester, with their class times.',
    },
    calendar: {
      title: 'Semester calendar added',
      hint: 'Upload it or enter the dates yourself. Scholara marks exam periods, holidays and breaks, and plans around them.',
    },
    materials: {
      title: 'Course materials added and estimated',
      hint: 'Every course needs at least one material with a study estimate.',
    },
    preferences: {
      title: 'Study preferences checked',
      hint: 'Your study days, times, daily hours and longest session.',
    },
    plan: {
      title: 'Plan my study sessions',
      hint: 'Scholara suggests sessions before your exams and deadlines; you accept the ones you want.',
    },
  }

  return (
    <Card className={cn('space-y-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-h3 text-ink">Set up your semester</h2>
          <p className="mt-0.5 text-sm text-ink-muted">{doneCount} of {STEP_ORDER.length} done</p>
        </div>
        <Button size="sm" variant="ghost" loading={busy === 'hide'} onClick={() => void run('hide', onHide)}>
          Hide
        </Button>
      </div>

      <ol className="divide-y divide-line">
        {STEP_ORDER.map((key) => {
          const done = steps[key]
          const Icon = done ? CircleCheck : Circle
          return (
            <li key={key} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', done ? 'text-primary-600' : 'text-ink-muted')} />
                <div className="min-w-0">
                  <p className={cn('text-sm font-medium', done ? 'text-ink-muted' : 'text-ink')}>
                    {text[key].title}
                    <span className="sr-only">{done ? ' (done)' : ' (not done)'}</span>
                  </p>
                  {!done && <p className="mt-0.5 text-sm text-ink-muted">{text[key].hint}</p>}
                </div>
              </div>
              {!done && <div className="flex shrink-0 flex-wrap gap-2 pl-8 sm:pl-0">{actions[key]}</div>}
            </li>
          )
        })}
      </ol>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  )
}
