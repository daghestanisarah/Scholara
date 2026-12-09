import { useMemo } from 'react'
import { CircleAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { CourseWeekCard } from '@/features/overview/CourseWeekCard'
import { NextExamCard } from '@/features/overview/NextExamCard'
import { OverviewSkeleton } from '@/features/overview/OverviewSkeleton'
import { OVERVIEW_GRID } from '@/features/overview/overviewLayout'
import {
  buildCourseLookup,
  countDeadlinesWithin,
  selectCourseWeek,
  selectLatestNotifications,
  selectStudyPlan,
  selectUpcomingDeadlines,
  selectUpcomingExams,
  statusWhenNotCompleted,
} from '@/features/overview/overviewSelectors'
import { RemindersCard } from '@/features/overview/RemindersCard'
import { StudyPlanCard } from '@/features/overview/StudyPlanCard'
import { useOverviewData } from '@/features/overview/useOverviewData'
import { useNotifications } from '@/hooks/useNotifications'
import { useNow } from '@/hooks/useNow'
import { useToast } from '@/hooks/useToast'
import { pluralize } from '@/lib/academics'
import { formatLongDate, getGreeting } from '@/lib/dates'
import { displayFirstName } from '@/lib/student'
import type { StudySession } from '@/types'

/** Overview (dashboard): the student's day at a glance. Layout: see overviewLayout.ts. */
export default function HomePage() {
  const now = useNow()
  const { toast, dismissToast } = useToast() // e.g. the welcome toast after signing up
  const { data, error, setSessionStatus } = useOverviewData()
  // Shared with the bell: reading one anywhere, or switching a type off in Settings, updates both
  const { notifications, unreadCount, loaded: notificationsLoaded } = useNotifications()
  const latestNotifications = useMemo(() => selectLatestNotifications(notifications), [notifications])

  const view = useMemo(() => {
    if (!data) return null
    const courses = buildCourseLookup(data.courses)
    const allDeadlines = selectUpcomingDeadlines(data.assignments, data.projects, now, Infinity)
    return {
      courses,
      plan: selectStudyPlan(data.sessions, now),
      exams: selectUpcomingExams(data.exams, now),
      deadlinesThisWeek: countDeadlinesWithin(allDeadlines, 7),
      courseWeek: selectCourseWeek(data.progress, data.sessions, data.assignments, data.projects, data.exams, courses, now),
    }
  }, [data, now])

  if (error) {
    return (
      <Card>
        <EmptyState icon={CircleAlert} title="Something went wrong" description={error} />
      </Card>
    )
  }
  if (!data || !view) return <OverviewSkeleton />

  const toggleCompleted = (session: StudySession) =>
    setSessionStatus(
      session.id,
      session.status === 'completed' ? statusWhenNotCompleted(session, now) : 'completed',
    )

  const sessionsToday = view.plan.today.length
  const subtitle = `You have ${sessionsToday > 0 ? pluralize(sessionsToday, 'study session') : 'no study sessions'} today and ${pluralize(view.deadlinesThisWeek, 'deadline')} in the next 7 days.`

  return (
    <>
      <PageHeader
        variant="hero"
        eyebrow={formatLongDate(now)}
        title={`${getGreeting(now)}, ${displayFirstName(data.student)}`}
        description={subtitle}
      />

      <div className={OVERVIEW_GRID.grid}>
        {/* Row 2 */}
        <StudyPlanCard
          plan={view.plan}
          courses={view.courses}
          now={now}
          onToggleCompleted={toggleCompleted}
          className={OVERVIEW_GRID.wide}
        />
        <NextExamCard exams={view.exams} courses={view.courses} className={OVERVIEW_GRID.narrow} />

        {/* Row 3: one full-width card */}
        <CourseWeekCard items={view.courseWeek} className={OVERVIEW_GRID.full} />

        {/* Row 4 */}
        <RemindersCard
          notifications={latestNotifications}
          loaded={notificationsLoaded}
          unreadCount={unreadCount}
          courses={view.courses}
          now={now}
          className={OVERVIEW_GRID.full}
        />
      </div>

      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
