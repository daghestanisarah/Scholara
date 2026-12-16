/**
 * Study sessions (repeating series, the batch function and its Undo), study tasks and materials in
 * Supabase (part 5, D-061), through the services as the app calls them. Seeded at the frozen NOW, the
 * demo student reads like the mock at NOW and "Plan for me" makes the same plan. The clock is set
 * with a fake `Date`, so "planned" and "missed" are tested on both sides of now.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockStudent } from '@/data/mock/student'
import { toSessionInput } from '@/features/planner/suggestionText'
import { teachingWeekOne } from '@/lib/academicCalendar'
import { addDays, atMinutes, startOfWeek } from '@/lib/dates'
import { expandSeries, seriesDeleteBatch, seriesDrafts, seriesEditBatch, seriesMembers, type SeriesEdit } from '@/lib/sessionSeries'
import { planStudy } from '@/lib/studyPlan'
import { supabaseAssignmentService as assignments } from '@/services/supabase/assignmentService'
import { supabase } from '@/services/supabase/client'
import { supabaseCourseMaterialService as materials } from '@/services/supabase/courseMaterialService'
import { supabaseCourseService as courses } from '@/services/supabase/courseService'
import { supabaseExamService as exams } from '@/services/supabase/examService'
import { supabaseProjectService as projects } from '@/services/supabase/projectService'
import { supabaseStudySessionService as sessions } from '@/services/supabase/studySessionService'
import { supabaseStudyTaskService as tasks } from '@/services/supabase/studyTaskService'
import type { CourseMaterial, MaterialAnalysis, PlanHorizon, RelatedItem, RepeatRule, StudySession, SuggestedSession } from '@/types'
import { DEMO_PASSWORD as SEED_PASSWORD } from '../../scripts/seed/buildSeedSql'
import type { MockSnapshot } from '../../scripts/seed/mockSnapshot'
import { NOW } from '../now'
import { reseed, seedId, snapshotAt } from './support/seed'
import { anonClient, browserEnv, createStudent, deleteStudents, psql, psqlJson, type TestStudent } from './support/stack'

let mock: MockSnapshot
let owner: TestStudent | undefined
let other: TestStudent | undefined

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  mock = await snapshotAt(NOW)
  reseed(NOW)
  ;[owner, other] = await Promise.all([createStudent('Planner'), createStudent('Other')])
}, 120_000)

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(owner, other)
  reseed() // back to the normal demo (seeded now)
  vi.unstubAllEnvs()
})

beforeEach(() => setNow(NOW))
afterEach(() => void vi.useRealTimers())

/** What the app's clock says (only `Date`; requests and timers stay real). */
function setNow(now: Date) {
  vi.useFakeTimers({ toFake: ['Date'], now })
}

async function signInAs(email: string, password: string) {
  vi.useRealTimers()
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email, password })
  if (error) throw error
}

const byId = <T extends { id: string }>(items: T[]) => [...items].sort((a, b) => a.id.localeCompare(b.id))
const seedRef = (ref: RelatedItem): RelatedItem => ({ ...ref, id: seedId(ref.id) })

/** The mock sessions at `now`, like `withStatus` in the mock data. */
function mockSessionsAt(now: Date): StudySession[] {
  return mock.sessions.map(({ skipped, ...session }) => ({
    ...session,
    status: new Date(session.end) < now ? (skipped ? 'missed' : 'completed') : 'planned',
  }))
}

const seededSession = (session: StudySession): StudySession => ({
  ...session,
  id: seedId(session.id),
  courseId: seedId(session.courseId),
  ...(session.relatedTo && { relatedTo: seedRef(session.relatedTo) }),
})
const seededMaterial = (material: CourseMaterial): CourseMaterial => ({ ...material, id: seedId(material.id), courseId: seedId(material.courseId) })

// ── The demo student ──────────────────────────────────────────────────

describe('the demo student (seeded at NOW) reads like the mock at NOW', () => {
  beforeAll(() => signInAs(mockStudent.email, SEED_PASSWORD))

  it('sessions (sorted by start, with their status), tasks and materials: the same values', async () => {
    const read = await sessions.getStudySessions()
    expect(byId(read)).toEqual(byId(mockSessionsAt(NOW).map(seededSession)))
    expect(read.map((session) => session.start)).toEqual(read.map((session) => session.start).sort())
    expect(new Set(read.map((session) => session.status))).toEqual(new Set(['completed', 'missed', 'planned']))

    expect(byId(await tasks.getStudyTasks())).toEqual(byId(mock.studyTasks.map((task) => ({ ...task, id: seedId(task.id), courseId: seedId(task.courseId) }))))
    expect(byId(await materials.getCourseMaterials())).toEqual(byId(mock.materials.map(seededMaterial)))
  })

  it('by course, and an old mock id finds nothing', async () => {
    const cs301 = seedId('course-cs301')
    expect(byId(await sessions.getStudySessionsByCourse(cs301))).toEqual(
      byId(mockSessionsAt(NOW).filter((item) => item.courseId === 'course-cs301').map(seededSession)),
    )
    expect(await materials.getMaterialsByCourse(cs301)).toHaveLength(mock.materials.filter((item) => item.courseId === 'course-cs301').length)
    expect(await sessions.getStudySessionsByCourse('course-cs301')).toEqual([])
    expect(await materials.getMaterialsByCourse('course-cs301')).toEqual([])
    await expect(sessions.updateStudySession('ss-01', { title: 'x' })).rejects.toThrow('Study session ss-01 not found')
    await expect(sessions.deleteStudySession('ss-01')).rejects.toThrow('Study session ss-01 not found')
  })

  it('Moodle materials: the estimate and the study plan are the student’s, the details are not (D-030)', async () => {
    const moodle = mock.materials.find((item) => item.source === 'moodle')!
    const id = seedId(moodle.id)
    await expect(materials.updateMaterial(id, { title: 'Mine' })).rejects.toThrow('Materials from Moodle can’t be changed here')
    await expect(materials.deleteMaterial(id)).rejects.toThrow('Materials from Moodle can’t be changed here')
    const direct = await supabase().from('materials').update({ title: 'Mine' }).eq('id', id).select('id')
    expect(direct.error?.code).toBe('42501')

    expect((await materials.setEstimateOverride(id, { complexity: 'high', estimatedMinutes: 210 })).estimateOverride).toEqual({
      complexity: 'high', estimatedMinutes: 210, editedAt: NOW.toISOString(),
    })
    const planned = await materials.setMaterialStudyPlan(id, { estimatedMinutes: 45, priority: 'high' })
    expect(planned.studyPlan).toMatchObject({ estimatedMinutes: 45, priority: 'high' })
    // Back to how it was, for the plan below
    await materials.setEstimateOverride(id, null)
    await materials.setMaterialStudyPlan(id, moodle.studyPlan ?? null)
    if (!moodle.studyPlan) expect((await materials.getCourseMaterials()).find((item) => item.id === id)).toEqual(seededMaterial(moodle))
  })

  describe('Plan for me', () => {
    const weekOne = () => teachingWeekOne([], { currentWeek: mockStudent.currentWeek, now: NOW })!

    /** The plan from what the database returns, as `usePlanReview` makes it. */
    async function savedPlan(horizon: PlanHorizon) {
      const [courseList, examList, assignmentList, projectList, materialList, sessionList] = await Promise.all([
        courses.getCourses(), exams.getExams(), assignments.getAssignments(), projects.getProjects(), materials.getCourseMaterials(), sessions.getStudySessions(),
      ])
      return planStudy({
        now: NOW, horizon, preferences: mock.student.preferences, weekOne: weekOne(), courses: courseList, exams: examList, events: [],
        assignments: assignmentList, projects: projectList, materials: materialList, sessions: sessionList,
      })
    }
    const mockPlan = (horizon: PlanHorizon, accepted: StudySession[] = []) =>
      planStudy({
        now: NOW, horizon, preferences: mock.student.preferences, weekOne: weekOne(), courses: mock.courses, exams: mock.exams, events: [],
        assignments: mock.assignments, projects: mock.projects, materials: mock.materials, sessions: [...mockSessionsAt(NOW), ...accepted],
      })
    /** What the student sees and saves (a suggestion's own id isn't saved). */
    const shown = (items: SuggestedSession[]) => items.map(toSessionInput)
    const seededInputs = (items: SuggestedSession[]) =>
      shown(items).map((input) => ({ ...input, courseId: seedId(input.courseId), ...(input.relatedTo && { relatedTo: seedRef(input.relatedTo) }) }))

    it('makes the mock’s plan from the saved data, for every horizon', async () => {
      for (const horizon of ['week', 'two_weeks', 'until_exams'] as const) {
        const [saved, expected] = [await savedPlan(horizon), mockPlan(horizon)]
        expect(saved.suggestions.length).toBeGreaterThan(0)
        expect(shown(saved.suggestions)).toEqual(seededInputs(expected.suggestions))
        expect(saved.summary).toEqual(expected.summary)
        expect(saved.shortfalls.map((item) => item.text)).toEqual(expected.shortfalls.map((item) => item.text))
      }
    })

    it('accepted suggestions are saved as Scholara’s, with their reason, and are not suggested again', async () => {
      const first = await savedPlan('week')
      const accepted = await Promise.all(first.suggestions.map((suggestion) => sessions.createStudySession(toSessionInput(suggestion))))
      for (const [index, session] of accepted.entries()) {
        expect(session).toEqual({ ...toSessionInput(first.suggestions[index]), id: expect.any(String), status: 'planned' })
        expect(session).toMatchObject({ isAutoGenerated: true, reason: expect.stringMatching(/\S/) })
      }
      const ids = new Set(accepted.map((session) => session.id))
      expect(byId((await sessions.getStudySessions()).filter((session) => ids.has(session.id)))).toEqual(byId(accepted))

      // Running again counts them, exactly like the mock does after accepting: no duplicates
      const again = await savedPlan('week')
      const mockAccepted = mockPlan('week').suggestions.map((item, index): StudySession => ({ ...toSessionInput(item), id: `accepted-${index}`, status: 'planned', isAutoGenerated: true }))
      expect(shown(again.suggestions)).toEqual(seededInputs(mockPlan('week', mockAccepted).suggestions))
      for (const suggestion of again.suggestions) {
        expect(accepted.some((session) => session.start < suggestion.end && session.end > suggestion.start)).toBe(false)
      }
      await sessions.applyStudySessionBatch({ remove: [...ids] })
    })
  })
})

// ── A new student ─────────────────────────────────────────────────────

const nextMonday = addDays(startOfWeek(NOW), 7)
const RULE: RepeatRule = { interval: 1, weekdays: ['monday'], until: '2027-01-04', skipNoClassDays: true }
/** The time in Amman, "Mon 18:00" (what the student sees). */
const timeOf = (session: StudySession) => {
  const start = new Date(session.start)
  return `${start.toLocaleDateString('en-GB', { weekday: 'short' })} ${start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

describe('a new student plans their own work', () => {
  let courseId = ''
  const details = () => ({ courseId, title: 'Weekly review', type: 'lecture_review' as const })
  const rowsOf = (student: TestStudent) =>
    psqlJson<unknown[]>(`select coalesce(json_agg(s order by s.id), '[]') from public.study_sessions s where user_id = '${student.id}'`)
  const rulesOf = (student: TestStudent) =>
    psqlJson<{ id: string; until_date: string }[]>(`select coalesce(json_agg(r order by r.id), '[]') from public.session_series r where user_id = '${student.id}'`)

  beforeAll(async () => {
    await signInAs(owner!.email, owner!.password)
    courseId = (await courses.createCourse({ code: 'CS101', title: 'Intro', instructor: '', credits: 3, color: 'sky', description: '', meetings: [] })).id
  })

  afterEach(async () => {
    const left = await sessions.getStudySessions()
    if (left.length > 0) await sessions.applyStudySessionBatch({ remove: left.map((session) => session.id) })
  })

  /** Four Mondays at 18:00, saved as one batch. */
  async function addSeries() {
    const start = atMinutes(nextMonday, 18 * 60)
    const { occurrences } = expandSeries({ start, end: atMinutes(nextMonday, 19 * 60) }, RULE, [])
    const seriesId = sessions.newSeriesId([])
    const result = await sessions.applyStudySessionBatch({ add: seriesDrafts({ ...details(), notes: 'Slides first' }, seriesId, RULE, occurrences) })
    return { seriesId, result, list: await sessions.getStudySessions() }
  }
  const editTo = (target: StudySession, hour: number, changes: Partial<SeriesEdit> = {}): SeriesEdit => {
    const day = new Date(target.start)
    return { ...details(), start: atMinutes(day, hour * 60), end: atMinutes(day, hour * 60 + 60), rule: target.repeat!.rule, ...changes }
  }
  const context = () => ({ now: NOW, events: [], newSeriesId: sessions.newSeriesId([]) })

  describe('status: only completion is stored (D-054)', () => {
    it('an uncompleted session is planned before now and missed after it; completing holds on both sides', async () => {
      const start = new Date(NOW.getTime() + 60 * 60_000)
      const end = new Date(NOW.getTime() + 2 * 60 * 60_000)
      const before = NOW
      const atEnd = end
      const after = new Date(end.getTime() + 1)
      const { id } = await sessions.createStudySession({ ...details(), start: start.toISOString(), end: end.toISOString() })
      const statusAt = async (now: Date) => {
        setNow(now)
        return (await sessions.getStudySessions()).find((session) => session.id === id)!.status
      }
      const completedAt = () => psql(`select coalesce(completed_at::text, 'none') from public.study_sessions where id = '${id}'`)

      expect([await statusAt(before), await statusAt(start), await statusAt(atEnd), await statusAt(after)]).toEqual(['planned', 'planned', 'planned', 'missed'])
      expect(completedAt()).toBe('none')

      // Asking for "missed" or "planned" stores nothing: the time decides
      setNow(before)
      expect((await sessions.updateStudySessionStatus(id, 'missed')).status).toBe('planned')
      setNow(after)
      expect((await sessions.updateStudySessionStatus(id, 'planned')).status).toBe('missed')
      expect(completedAt()).toBe('none')

      expect((await sessions.updateStudySessionStatus(id, 'completed')).status).toBe('completed')
      expect([await statusAt(before), await statusAt(after)]).toEqual(['completed', 'completed'])
      // Saving it as completed again keeps the first time
      const first = completedAt()
      setNow(addDays(after, 1))
      await sessions.updateStudySession(id, { status: 'completed', title: 'Renamed' })
      expect(completedAt()).toBe(first)

      setNow(after)
      expect((await sessions.updateStudySessionStatus(id, 'planned')).status).toBe('missed')
      // Moved to later, it is planned again
      const later = addDays(after, 1)
      expect((await sessions.updateStudySession(id, { start: later.toISOString(), end: addDays(later, 1).toISOString() })).status).toBe('planned')
    })
  })

  it('one session: added, edited, its optional fields cleared, deleted; the end must follow the start', async () => {
    const task = await tasks.createStudyTask({ courseId, title: 'Past papers' })
    const input = {
      ...details(), start: '2026-12-14T15:00:00.000Z', end: '2026-12-14T16:00:00.000Z', notes: 'Bring notes', relatedTo: { type: 'task' as const, id: task.id },
    }
    const added = await sessions.createStudySession(input)
    expect(added).toEqual({ ...input, id: expect.stringMatching(/^[0-9a-f-]{36}$/), status: 'planned', isAutoGenerated: false })
    expect((await sessions.updateStudySession(added.id, { title: 'Moved', end: '2026-12-14T17:00:00.000Z' }))).toEqual({ ...added, title: 'Moved', end: '2026-12-14T17:00:00.000Z' })
    const cleared = await sessions.updateStudySession(added.id, { notes: undefined, relatedTo: undefined })
    expect(cleared).not.toHaveProperty('notes')
    expect(cleared).not.toHaveProperty('relatedTo')
    await expect(sessions.updateStudySession(added.id, { end: input.start })).rejects.toThrow('A session must end after it starts')
    await expect(sessions.createStudySession({ ...input, end: input.start })).rejects.toThrow('A session must end after it starts')
    await sessions.deleteStudySession(added.id)
    expect(await sessions.getStudySessions()).toEqual([])
    await expect(sessions.deleteStudySession(added.id)).rejects.toThrow('not found')
    await tasks.deleteStudyTask(task.id)
  })

  describe('repeating sessions (D-048)', () => {
    it('a series: one saved rule, one session per slot; Undo removes both', async () => {
      const { seriesId, result, list } = await addSeries()
      expect(list.map((session) => session.repeat?.slot)).toEqual(['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04'])
      expect(list).toEqual(result.added)
      expect(list[0]).toMatchObject({ notes: 'Slides first', status: 'planned', repeat: { seriesId, rule: RULE } })
      expect(rulesOf(owner!)).toHaveLength(1)
      await sessions.applyStudySessionBatch(result.undo)
      expect(await sessions.getStudySessions()).toEqual([])
      expect(rulesOf(owner!)).toEqual([])
    })

    it('"This session": changed on its own, marked detached; the others keep their time', async () => {
      const { list } = await addSeries()
      const { put } = seriesEditBatch(list, list[1], 'this', editTo(list[1], 20), context())
      await sessions.updateStudySession(list[1].id, { start: put[0].start, end: put[0].end, detached: true })
      const after = await sessions.getStudySessions()
      expect(after.map(timeOf)).toEqual(['Mon 18:00', 'Mon 20:00', 'Mon 18:00', 'Mon 18:00'])
      expect(after.map((session) => session.detached ?? false)).toEqual([false, true, false, false])
    })

    it('"All": every session moves except the detached one, which keeps its own time; Undo brings back the exact sessions', async () => {
      const { seriesId, list } = await addSeries()
      const tuesday = addDays(new Date(list[1].start), 1)
      await sessions.updateStudySession(list[1].id, {
        start: atMinutes(tuesday, 20 * 60).toISOString(), end: atMinutes(tuesday, 21 * 60).toISOString(), title: 'My own time', detached: true,
      })
      const before = await sessions.getStudySessions()
      const rows = rowsOf(owner!)

      const result = await sessions.applyStudySessionBatch(
        seriesEditBatch(before, before[0], 'all', editTo(before[0], 7, { title: 'Morning review', rule: { ...RULE, until: '2027-01-11' } }), context()),
      )
      const after = await sessions.getStudySessions()
      expect(after.map((session) => `${session.title} ${timeOf(session)}`)).toEqual([
        'Morning review Mon 07:00', 'My own time Tue 20:00', 'Morning review Mon 07:00', 'Morning review Mon 07:00', 'Morning review Mon 07:00',
      ])
      expect(after.find((session) => session.detached)?.id).toBe(list[1].id)
      expect(new Set(after.map((session) => `${session.repeat?.seriesId} ${session.repeat?.rule.until}`))).toEqual(new Set([`${seriesId} 2027-01-11`]))
      // What the page shows from the result is what a reload reads
      expect(byId([...result.put, ...result.added])).toEqual(byId(after))

      await sessions.applyStudySessionBatch(result.undo)
      expect(await sessions.getStudySessions()).toEqual(before)
      expect(rowsOf(owner!)).toEqual(rows)
    })

    it('"This and following": a new series from that day, the earlier ones end before it; the detached one keeps its time; Undo', async () => {
      const { seriesId, list } = await addSeries()
      await sessions.updateStudySession(list[2].id, {
        start: atMinutes(new Date(list[2].start), 21 * 60).toISOString(), end: atMinutes(new Date(list[2].start), 22 * 60).toISOString(), detached: true,
      })
      const before = await sessions.getStudySessions()
      const rows = rowsOf(owner!)

      const result = await sessions.applyStudySessionBatch(seriesEditBatch(before, before[1], 'following', editTo(before[1], 8), context()))
      const after = await sessions.getStudySessions()
      expect(after.map(timeOf)).toEqual(['Mon 18:00', 'Mon 08:00', 'Mon 21:00', 'Mon 08:00'])
      expect(after[0].repeat).toMatchObject({ seriesId, rule: { until: '2026-12-20' } })
      const following = after[1].repeat!.seriesId
      expect(following).not.toBe(seriesId)
      expect(seriesMembers(after, following)).toHaveLength(3)
      expect(rulesOf(owner!)).toHaveLength(2)

      await sessions.applyStudySessionBatch(result.undo)
      expect(await sessions.getStudySessions()).toEqual(before)
      expect(rowsOf(owner!)).toEqual(rows)
      expect(rulesOf(owner!).map((rule) => rule.id)).toEqual([seriesId])
    })

    it('deleting: completed ones stay on "All"; "This session" deletes one; Undo restores the completion time too', async () => {
      const { list } = await addSeries()
      await sessions.updateStudySessionStatus(list[0].id, 'completed')
      const before = await sessions.getStudySessions()
      const rows = rowsOf(owner!)
      setNow(addDays(NOW, 1)) // a re-made completion time would show

      const all = await sessions.applyStudySessionBatch(seriesDeleteBatch(before, before[1], 'all'))
      expect(all.removed).toHaveLength(3)
      expect((await sessions.getStudySessions()).map((session) => session.status)).toEqual(['completed'])
      await sessions.applyStudySessionBatch(all.undo)
      expect(rowsOf(owner!)).toEqual(rows)

      const one = await sessions.applyStudySessionBatch(seriesDeleteBatch(before, before[0], 'this'))
      expect(await sessions.getStudySessions()).toHaveLength(3)
      await sessions.applyStudySessionBatch(one.undo)
      expect(rowsOf(owner!)).toEqual(rows)
      expect(await sessions.getStudySessions()).toEqual(before)
    })

    it('"This and following" delete shortens the rule of the ones that stay, for the sessions on screen too', async () => {
      const { list } = await addSeries()
      const result = await sessions.applyStudySessionBatch(seriesDeleteBatch(list, list[2], 'following'))
      expect(result.put).toEqual(await sessions.getStudySessions())
      expect(result.put.map((session) => session.repeat?.rule.until)).toEqual(['2026-12-27', '2026-12-27'])
      await sessions.applyStudySessionBatch(result.undo)
      expect(await sessions.getStudySessions()).toEqual(list)
    })

    it('Undo still works when the session’s item was deleted meanwhile: it comes back without the link (D-030)', async () => {
      const task = await tasks.createStudyTask({ courseId, title: 'Temporary' })
      const session = await sessions.createStudySession({ ...details(), start: '2026-12-14T15:00:00.000Z', end: '2026-12-14T16:00:00.000Z', relatedTo: { type: 'task', id: task.id } })
      const { undo } = await sessions.applyStudySessionBatch({ remove: [session.id] })
      await tasks.deleteStudyTask(task.id)
      await sessions.applyStudySessionBatch(undo)
      const { relatedTo: _gone, ...unlinked } = session
      expect(await sessions.getStudySessions()).toEqual([unlinked])
    })
  })

  describe('the batch is all or nothing', () => {
    it.each([
      ['a new session with no title', () => ({ add: [{ ...details(), title: ' ', start: '2026-12-15T15:00:00.000Z', end: '2026-12-15T16:00:00.000Z' }] })],
      ['a new session for an item that doesn’t exist', () => ({ add: [{ ...details(), start: '2026-12-15T15:00:00.000Z', end: '2026-12-15T16:00:00.000Z', relatedTo: { type: 'exam' as const, id: crypto.randomUUID() } }] })],
      ['an id to remove that doesn’t exist', () => ({ remove: [crypto.randomUUID()] })],
    ])('%s: nothing else in the batch is saved', async (_what, bad) => {
      const { list } = await addSeries()
      const rows = rowsOf(owner!)
      const rules = rulesOf(owner!)
      const good = seriesEditBatch(list, list[1], 'following', editTo(list[1], 8), context())
      const wrong: { add?: typeof good.add; remove?: string[] } = bad()
      await expect(
        sessions.applyStudySessionBatch({ put: good.put, remove: [...good.remove, ...(wrong.remove ?? [])], add: [...good.add, ...(wrong.add ?? [])] }),
      ).rejects.toThrow()
      expect(rowsOf(owner!)).toEqual(rows)
      expect(rulesOf(owner!)).toEqual(rules)
    })

    it('refuses the same session twice and wrong times', async () => {
      const { list } = await addSeries()
      await expect(sessions.applyStudySessionBatch({ put: [list[0]], remove: [list[0].id] })).rejects.toThrow('Each session can appear only once')
      await expect(sessions.applyStudySessionBatch({ remove: [list[0].id], put: [{ ...list[1], end: list[1].start }] })).rejects.toThrow('A session must end after it starts')
      expect(await sessions.getStudySessions()).toEqual(list)
    })
  })

  describe('row-level security on the batch function (two students)', () => {
    /** The function called directly by the other student, as a changed browser could. */
    const callAsOther = (args: Partial<Record<'p_series' | 'p_put' | 'p_remove' | 'p_add', unknown>>) =>
      other!.db.rpc('apply_session_batch', { p_series: [], p_put: [], p_remove: [], p_add: [], ...args })
    const rawSession = (changes: Record<string, unknown>) => ({
      course_id: otherCourse, title: 'Planted', type: 'reading', starts_at: '2026-12-15T15:00:00Z', ends_at: '2026-12-15T16:00:00Z', ...changes,
    })
    let otherCourse = ''

    beforeAll(async () => {
      const { data, error } = await other!.db.from('courses').insert({ code: 'CS900', title: 'Theirs' }).select('id').single()
      if (error) throw error
      otherCourse = data.id as string
    })

    it('can’t remove, change, read or add into another student’s plan', async () => {
      const { seriesId, list } = await addSeries()
      const task = await tasks.createStudyTask({ courseId, title: 'Mine' })
      const rows = rowsOf(owner!)
      const rules = rulesOf(owner!)

      const removed = await callAsOther({ p_remove: [list[0].id] })
      expect(removed.error?.code).toBe('P0002') // the same answer as for an id that doesn't exist
      expect(removed.data).toBeNull()
      const put = await callAsOther({ p_put: [rawSession({ id: list[0].id, completed: true })] })
      expect(put.error).not.toBeNull()
      expect((await callAsOther({ p_add: [rawSession({ course_id: courseId })] })).error?.code).toBe('23503')
      expect((await callAsOther({ p_add: [rawSession({ task_id: task.id })] })).error?.code).toBe('23503')
      expect(rowsOf(other!)).toEqual([])

      // The same series id is their own series; a `user_id` in the data is ignored
      const rule = { id: seriesId, interval_weeks: 2, weekdays: ['friday'], until_date: '2027-02-01', skip_no_class_days: false, user_id: owner!.id }
      const own = await callAsOther({ p_series: [rule], p_add: [rawSession({ series_id: seriesId, series_slot: '2026-12-15', user_id: owner!.id })] })
      expect(own.error).toBeNull()
      expect((own.data as { added: { user_id: string }[] }).added.map((row) => row.user_id)).toEqual([other!.id])
      expect(rulesOf(other!)).toHaveLength(1)

      expect(rowsOf(owner!)).toEqual(rows)
      expect(rulesOf(owner!)).toEqual(rules)
      await tasks.deleteStudyTask(task.id)
    })

    it('runs as the caller, and nobody can call it without signing in', async () => {
      expect(psql(`select prosecdef from pg_proc where proname = 'apply_session_batch'`)).toBe('f')
      const { error } = await anonClient().rpc('apply_session_batch', { p_series: [], p_put: [], p_remove: [], p_add: [] })
      expect(error?.code).toBe('42501')
    })
  })

  it('more sessions than one request returns (1000) are all read', async () => {
    psql(`insert into public.study_sessions (user_id, course_id, title, type, starts_at, ends_at)
      select '${owner!.id}', '${courseId}', 'Session ' || n, 'reading', timestamptz '2026-01-01' + n * interval '1 hour', timestamptz '2026-01-01' + n * interval '1 hour' + interval '30 minutes'
      from generate_series(1, 1005) n`)
    const all = await sessions.getStudySessions()
    expect(all).toHaveLength(1005)
    expect(all.at(-1)?.title).toBe('Session 1005')
    psql(`delete from public.study_sessions where user_id = '${owner!.id}'`)
  })

  it('study tasks: added, edited (an empty estimate or priority clears it), deleted; their sessions stay', async () => {
    const added = await tasks.createStudyTask({ courseId, title: 'Past papers', estimatedMinutes: 90, priority: 'high' })
    expect(added).toEqual({ id: expect.any(String), courseId, title: 'Past papers', estimatedMinutes: 90, priority: 'high', createdAt: expect.any(String) })
    const second = await tasks.createStudyTask({ courseId, title: 'Flashcards' })
    expect(await tasks.getStudyTasks()).toEqual([added, second])
    const { estimatedMinutes: _minutes, priority: _priority, ...bare } = added
    expect(await tasks.updateStudyTask(added.id, { courseId, title: 'Papers' })).toEqual({ ...bare, title: 'Papers' })

    const session = await sessions.createStudySession({ ...details(), start: '2026-12-14T15:00:00.000Z', end: '2026-12-14T16:00:00.000Z', relatedTo: { type: 'task', id: added.id } })
    await tasks.deleteStudyTask(added.id)
    expect((await sessions.getStudySessions())[0]).toMatchObject({ id: session.id, title: session.title })
    expect((await sessions.getStudySessions())[0]).not.toHaveProperty('relatedTo')
    await expect(tasks.updateStudyTask(added.id, { courseId, title: 'x' })).rejects.toThrow(`Study task ${added.id} not found`)
    await expect(tasks.deleteStudyTask('task-cs301-1')).rejects.toThrow('Study task task-cs301-1 not found')
    await tasks.deleteStudyTask(second.id)
  })

  describe('materials', () => {
    const ANALYSIS: MaterialAnalysis = {
      pages: 12, topics: ['Loops'], difficulty: 6, complexity: 'medium', estimatedMinutes: 120, reasons: ['12 pages'], confidence: 'medium',
      analyzedAt: '2026-12-09T06:00:00.000Z', demo: true,
    }
    const saved = async (id: string) => (await materials.getCourseMaterials()).find((material) => material.id === id)

    it('a link and a note: saved, edited, deleted', async () => {
      const link = await materials.createLinkMaterial({ courseId, title: 'Loops video', type: 'reading', url: 'https://example.edu/loops' })
      expect(link).toEqual({ id: expect.any(String), kind: 'link', courseId, title: 'Loops video', type: 'reading', url: 'https://example.edu/loops', uploadedAt: expect.any(String), source: 'upload' })
      const note = await materials.createNoteMaterial({ courseId, title: 'My note', body: 'Line 1\nLine 2' })
      expect(note).toMatchObject({ kind: 'note', type: 'notes', body: 'Line 1\nLine 2' })
      expect(byId(await materials.getMaterialsByCourse(courseId))).toEqual(byId([link, note]))

      expect(await materials.updateMaterial(link.id, { title: 'Loops', url: 'https://example.edu/2', body: 'ignored' })).toEqual({ ...link, title: 'Loops', url: 'https://example.edu/2' })
      expect(await materials.updateMaterial(note.id, { body: 'New text' })).toEqual({ ...note, body: 'New text' })
      await expect(materials.createLinkMaterial({ courseId, title: 'Bad', type: 'reading', url: 'javascript:alert(1)' })).rejects.toThrow()
      await materials.deleteMaterial(link.id)
      await materials.deleteMaterial(note.id)
      expect(await materials.getCourseMaterials()).toEqual([])
      await expect(materials.deleteMaterial(note.id)).rejects.toThrow(`Material ${note.id} not found`)
    })

    it('the estimate, the student’s edit and the study plan are saved whole and read back the same', async () => {
      const { id } = await materials.createNoteMaterial({ courseId, title: 'Note', body: 'Text' })
      await materials.saveMaterialAnalysis(id, ANALYSIS)
      await materials.setEstimateOverride(id, { estimatedMinutes: 210, complexity: undefined, chapters: 2 })
      await materials.setMaterialStudyPlan(id, { priority: 'high' })
      const first = await saved(id)
      expect(first).toMatchObject({
        analysis: ANALYSIS,
        estimateOverride: { estimatedMinutes: 210, chapters: 2, editedAt: NOW.toISOString() },
        studyPlan: { priority: 'high', addedAt: NOW.toISOString() },
      })
      // A new estimate keeps the edit; a changed plan keeps its date
      setNow(addDays(NOW, 1))
      await materials.saveMaterialAnalysis(id, { ...ANALYSIS, estimatedMinutes: 60 })
      await materials.setMaterialStudyPlan(id, { estimatedMinutes: 45 })
      expect(await saved(id)).toMatchObject({
        analysis: { estimatedMinutes: 60 }, estimateOverride: first!.estimateOverride, studyPlan: { estimatedMinutes: 45, addedAt: NOW.toISOString() },
      })
      await materials.setEstimateOverride(id, null)
      await materials.setMaterialStudyPlan(id, null)
      const cleared = await saved(id)
      expect(cleared).not.toHaveProperty('estimateOverride')
      expect(cleared).not.toHaveProperty('studyPlan')
      await materials.deleteMaterial(id)
    })

    it('an upload: its details are saved, the file stays in this tab’s memory; a wrong file saves nothing', async () => {
      const file = new File(['%PDF-1.7 test'], 'Lecture 1.pdf', { type: 'application/pdf' })
      const material = await materials.uploadMaterialFile({ courseId, title: 'Lecture 1', type: 'slides', file })
      expect(material).toMatchObject({ kind: 'file', fileName: 'Lecture 1.pdf', fileType: 'pdf', fileSizeKb: 1, source: 'upload' })
      expect(await materials.getMaterialFile(material.id)).toBe(file)
      expect(await saved(material.id)).toEqual(material)
      await expect(
        materials.uploadMaterialFile({ courseId, title: 'Fake', type: 'slides', file: new File(['plain text'], 'fake.pdf') }),
      ).rejects.toThrow('doesn’t look like a real PDF file')
      expect(await materials.getCourseMaterials()).toHaveLength(1)
      await materials.deleteMaterial(material.id)
      expect(await materials.getMaterialFile(material.id)).toBeNull()
    })
  })
})
