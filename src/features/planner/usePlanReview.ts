import { useCallback, useState } from 'react'
import { setCurrentStudent } from '@/hooks/useCurrentStudent'
import { pluralize } from '@/lib/academics'
import { planStudy } from '@/lib/studyPlan'
import { updateSemesterSetup } from '@/services/studentService'
import type { NewStudySessionInput } from '@/services/studySessionService'
import type { ID, PlanFix, PlanHorizon, PlanOptions, Student, StudyPlan, StudySession, SuggestedSession } from '@/types'
import { toSessionInput } from './suggestionText'
import type { PlannerData } from './usePlannerData'

export interface PlanFeedback {
  tone: 'success' | 'warning' | 'danger'
  message: string
  undo?: () => Promise<unknown>
}

interface PlanReviewOptions {
  data: PlannerData | null
  student: Student | null
  now: Date
  weekOne: Date | null
  createSession: (input: NewStudySessionInput) => Promise<StudySession>
  deleteSession: (id: ID) => Promise<void>
  notify: (feedback: PlanFeedback) => void
}

const byStart = (a: SuggestedSession, b: SuggestedSession) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)

/**
 * "Plan for me" review (D-043): the suggestions live only here (page state) until the student accepts
 * them. Accepting saves a normal planned session (marked as Scholara's, with its reason) and offers
 * Undo. Running again keeps accepted sessions (they are saved, so the plan counts them) and replaces
 * the suggestions not accepted yet. A fix ("Also use afternoons", D-045) runs the plan again with it,
 * for this plan only: nothing is saved to Settings.
 */
export function usePlanReview({ data, student, now, weekOne, createSession, deleteSession, notify }: PlanReviewOptions) {
  /** The last run; null = not reviewing. */
  const [plan, setPlan] = useState<StudyPlan | null>(null)
  const [pending, setPending] = useState<SuggestedSession[]>([])

  /** The plan for `horizon` from the current data (the modal's summary, and the run itself). */
  const preview = useCallback(
    (horizon: PlanHorizon, options?: PlanOptions): StudyPlan | null => {
      if (!data || !student || !weekOne) return null
      return planStudy({
        now,
        horizon,
        preferences: student.preferences,
        weekOne,
        courses: data.courses,
        exams: data.exams,
        events: data.events,
        assignments: data.assignments,
        projects: data.projects,
        materials: data.materials,
        sessions: data.sessions,
        options,
      })
    },
    [data, student, now, weekOne],
  )

  const run = (horizon: PlanHorizon, options?: PlanOptions): StudyPlan | null => {
    const next = preview(horizon, options)
    if (!next) return null
    setPlan(next)
    setPending(next.suggestions)
    return next
  }

  const markAccepted = () => {
    if (student?.setup?.planAccepted) return
    void updateSemesterSetup({ planAccepted: true })
      .then((saved) => setCurrentStudent({ ...saved }))
      .catch(() => undefined) // the checklist step is not worth an error message
  }

  const restore = (suggestions: SuggestedSession[]) =>
    setPending((current) => [...current.filter((item) => !suggestions.some((s) => s.id === item.id)), ...suggestions].sort(byStart))

  const accept = async (suggestion: SuggestedSession) => {
    setPending((current) => current.filter((item) => item.id !== suggestion.id))
    try {
      const saved = await createSession(toSessionInput(suggestion))
      markAccepted()
      notify({
        tone: 'success',
        message: `Added “${suggestion.title}” to your plan.`,
        undo: async () => {
          await deleteSession(saved.id)
          restore([suggestion])
        },
      })
    } catch {
      restore([suggestion])
      notify({ tone: 'danger', message: 'The session could not be added. Please try again.' })
    }
  }

  const acceptAll = async () => {
    const batch = pending
    if (batch.length === 0) return
    setPending([])
    const results = await Promise.allSettled(batch.map((suggestion) => createSession(toSessionInput(suggestion))))
    const saved = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
    const failed = batch.filter((_, index) => results[index].status === 'rejected')
    if (saved.length > 0) markAccepted()
    if (failed.length > 0) {
      restore(failed)
      notify({ tone: 'danger', message: `${pluralize(failed.length, 'session')} could not be added. Please try again.` })
      return
    }
    notify({
      tone: 'success',
      message: `Added ${pluralize(saved.length, 'session')} to your plan.`,
      undo: async () => {
        await Promise.all(saved.map((session) => deleteSession(session.id)))
        restore(batch)
      },
    })
  }

  /** Plans again with `fix` (the suggestions not accepted yet are replaced). */
  const applyFix = (fix: PlanFix): StudyPlan | null => (plan ? run(plan.horizon, fix.options) : null)

  const skip = (suggestion: SuggestedSession) => setPending((current) => current.filter((item) => item.id !== suggestion.id))

  /** Ends the review: the suggestions not accepted are dropped (accepted sessions stay). */
  const close = () => {
    setPlan(null)
    setPending([])
  }

  return { plan, pending, preview, run, accept, acceptAll, applyFix, skip, close }
}
