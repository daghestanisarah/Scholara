import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { CircleAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { CoursePaceCard } from '@/features/overview/CoursePaceCard'
import { FocusCard } from '@/features/overview/FocusCard'
import { NextExamCard } from '@/features/overview/NextExamCard'
import { OverviewSkeleton } from '@/features/overview/OverviewSkeleton'
import { OVERVIEW_GRID } from '@/features/overview/overviewLayout'
import { buildOverviewSubtitle, selectFocusItems, selectSetupSteps, selectStudyPlan, selectUnreadReminders, selectUpcomingDeadlines, selectUpcomingExams, selectWeekTimeline, type FocusItem } from '@/features/overview/overviewSelectors'
import { RemindersCard } from '@/features/overview/RemindersCard'
import { SetupSemesterCard } from '@/features/overview/SetupSemesterCard'
import { StudyPlanCard } from '@/features/overview/StudyPlanCard'
import { useOverviewData } from '@/features/overview/useOverviewData'
import { WeekTimeline } from '@/features/overview/WeekTimeline'
import {
  markNotificationAsRead,
  markNotificationAsUnread,
  unreadOverdueNotificationIds,
  useNotifications,
} from '@/hooks/useNotifications'
import { useNow } from '@/hooks/useNow'
import { setCurrentStudent } from '@/hooks/useCurrentStudent'
import { queueToast, useToast } from '@/hooks/useToast'
import { TimeZoneNotice } from '@/features/timeZone/TimeZoneNotice'
import { timeZoneLabel } from '@/lib/timeZone'
import { updateStudentTimeZone } from '@/services/studentService'
import { setTopbarPopover } from '@/hooks/useTopbarPopover'
import { nextExamPeriod, teachingWeekOne } from '@/lib/academicCalendar'
import { formatLongDate, getGreeting } from '@/lib/dates'
import { displayFirstName } from '@/lib/student'
import type { StudySession } from '@/types'
import { buildCourseLookup } from '@/lib/courses'
import { selectCourseWeek } from '@/lib/courseWeek'
import { statusWhenNotCompleted } from '@/lib/sessions'

/** Overview (dashboard): the student's week at a glance (D-033). Layout: see overviewLayout.ts. */
export default function HomePage() {
  const now = useNow()
  const location = useLocation()
  const { toast, showToast, dismissToast } = useToast() // welcome toast after signing up; "Marked as submitted"
  const { data, error, setSessionStatus, setTaskStatus, updateSetup } = useOverviewData()
  // Shared with the bell: reading one anywhere, or switching a type off in Settings, updates both
  const { notifications, unreadCount, loaded: notificationsLoaded } = useNotifications()
  const reminders = useMemo(() => selectUnreadReminders(notifications), [notifications])

  const view = useMemo(() => {
    if (!data) return null
    const courses = buildCourseLookup(data.courses)
    const allDeadlines = selectUpcomingDeadlines(data.assignments, data.projects, now, Infinity)
    const events = data.calendar?.events ?? []
    return {
      courses,
      focus: selectFocusItems(data.assignments, data.projects, now),
      timeline: selectWeekTimeline(data.sessions, data.assignments, data.projects, data.exams, now, events),
      plan: selectStudyPlan(data.sessions, now),
      exams: selectUpcomingExams(data.exams, now),
      examPeriod: nextExamPeriod(events, now),
      weekOne: teachingWeekOne(events, { currentWeek: data.student.currentWeek, now }),
      setup: selectSetupSteps({ hasCalendar: Boolean(data.calendar), courses: data.courses, materials: data.materials, setup: data.student.setup }),
      subtitle: buildOverviewSubtitle(data.sessions, allDeadlines, now),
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

  /**
   * Focus card → "Mark as submitted": saves the status, marks the item's overdue alert as read (so the
   * bell's count drops) and offers Undo, which restores both (same toast + Undo pattern as the planner).
   */
  const markSubmitted = async (item: FocusItem) => {
    const previous = item.status
    if (previous === 'graded') return // never the case for overdue (open) work; narrows the type
    const alertIds = unreadOverdueNotificationIds(item.id)
    if (!(await setTaskStatus(item.kind, item.id, 'submitted'))) {
      showToast({ tone: 'danger', message: `“${item.title}” could not be marked as submitted. Please try again.` })
      return
    }
    alertIds.forEach((id) => void markNotificationAsRead(id))

    const undo = async () => {
      if (await setTaskStatus(item.kind, item.id, previous)) {
        alertIds.forEach((id) => void markNotificationAsUnread(id))
        showToast({ tone: 'success', message: 'Change undone.' })
      } else {
        showToast({ tone: 'danger', message: 'The change could not be undone. Please try again.' })
      }
    }
    showToast({
      tone: 'success',
      message: `Marked “${item.title}” as submitted.`,
      action: { label: 'Undo', onClick: () => void undo() },
    })
  }

  const [focusItem, ...otherOverdue] = view.focus
  const openNotifications = () => setTopbarPopover({ name: 'notifications', locationKey: location.key })

  return (
    <>
      <PageHeader
        variant="hero"
        eyebrow={formatLongDate(now)}
        title={`${getGreeting(now)}, ${displayFirstName(data.student)}`}
        description={view.subtitle}
      />

      <TimeZoneNotice
        className="mb-6"
        timeZone={data.student.timeZone}
        onUseDeviceZone={async (zone) => {
          try {
            const student = await updateStudentTimeZone(zone)
            // The page opens again in the new zone (AppLayout), so the toast waits for it
            queueToast({ tone: 'success', message: `Saved. Scholara now uses ${timeZoneLabel(student.timeZone)}.` })
            setCurrentStudent(student)
          } catch (caught) {
            showToast({ tone: 'danger', message: 'Your time zone could not be saved. Please choose it in Settings.' })
            throw caught
          }
        }}
      />

      <div className={OVERVIEW_GRID.grid}>
        {focusItem && (
          <FocusCard
            item={focusItem}
            course={view.courses.get(focusItem.courseId)}
            moreCount={otherOverdue.length}
            onMarkSubmitted={(item) => void markSubmitted(item)}
            className={OVERVIEW_GRID.full}
          />
        )}

        {!data.student.setup?.checklistHidden && Object.values(view.setup).some((done) => !done) && (
          <SetupSemesterCard
            steps={view.setup}
            onPreferencesChecked={() => updateSetup({ preferencesChecked: true })}
            onHide={() => updateSetup({ checklistHidden: true })}
            className={OVERVIEW_GRID.full}
          />
        )}

        <WeekTimeline timeline={view.timeline} courses={view.courses} className={OVERVIEW_GRID.full} />

        <StudyPlanCard
          plan={view.plan}
          courses={view.courses}
          now={now}
          onToggleCompleted={toggleCompleted}
          className={OVERVIEW_GRID.wide}
        />
        <NextExamCard
          exams={view.exams}
          courses={view.courses}
          period={view.examPeriod}
          weekOne={view.weekOne}
          now={now}
          className={OVERVIEW_GRID.narrow}
        />

        <CoursePaceCard items={view.courseWeek} className={OVERVIEW_GRID.full} />

        {notificationsLoaded && reminders.length > 0 && (
          <RemindersCard
            reminders={reminders}
            moreCount={Math.max(0, unreadCount - reminders.length)}
            courses={view.courses}
            now={now}
            onOpenNotifications={openNotifications}
            className={OVERVIEW_GRID.full}
          />
        )}
      </div>

      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
