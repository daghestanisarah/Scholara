import { useMemo } from 'react'
import { CircleAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { DeadlinesCard } from '@/features/overview/DeadlinesCard'
import { NextExamCard } from '@/features/overview/NextExamCard'
import { OverviewSkeleton } from '@/features/overview/OverviewSkeleton'
import { OVERVIEW_GRID } from '@/features/overview/overviewLayout'
import {
  buildCourseLookup,
  countDeadlinesWithin,
  selectLatestNotifications,
  selectStudyPlan,
  selectUpcomingDeadlines,
  selectUpcomingExams,
  selectWeeklyProgress,
  statusWhenNotCompleted,
} from '@/features/overview/overviewSelectors'
import { RemindersCard } from '@/features/overview/RemindersCard'
import { StudyPlanCard } from '@/features/overview/StudyPlanCard'
import { useOverviewData } from '@/features/overview/useOverviewData'
import { WeeklyProgressCard } from '@/features/overview/WeeklyProgressCard'
import { useNow } from '@/hooks/useNow'
import { pluralize } from '@/lib/academics'
import { formatLongDate, getGreeting } from '@/lib/dates'
import type { StudySession } from '@/types'

/** Overview (dashboard): the student's day at a glance. Layout: see overviewLayout.ts. */
export default function HomePage() {
  const now = useNow()
  const { data, error, setSessionStatus } = useOverviewData()

  const view = useMemo(() => {
    if (!data) return null
    const courses = buildCourseLookup(data.courses)
    const allDeadlines = selectUpcomingDeadlines(data.assignments, data.projects, now, Infinity)
    return {
      courses,
      plan: selectStudyPlan(data.sessions, now),
      exams: selectUpcomingExams(data.exams, now),
      deadlines: allDeadlines.slice(0, 5),
      deadlinesThisWeek: countDeadlinesWithin(allDeadlines, 7),
      progress: selectWeeklyProgress(data.progress, data.sessions, courses, now),
      notifications: selectLatestNotifications(data.notifications),
      unreadCount: data.notifications.filter((notification) => !notification.read).length,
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
        title={`${getGreeting(now)}, ${data.student.firstName}`}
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

        {/* Row 3 */}
        <DeadlinesCard deadlines={view.deadlines} courses={view.courses} className={OVERVIEW_GRID.wide} />
        <WeeklyProgressCard items={view.progress} className={OVERVIEW_GRID.narrow} />

        {/* Row 4 */}
        <RemindersCard
          notifications={view.notifications}
          unreadCount={view.unreadCount}
          courses={view.courses}
          now={now}
          className={OVERVIEW_GRID.full}
        />
      </div>
    </>
  )
}
