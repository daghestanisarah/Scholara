import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CircleAlert, Pencil, SearchX, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { Toast } from '@/components/ui/Toast'
import { AssessmentsCard } from '@/features/courseDetail/AssessmentsCard'
import { CourseDetailHeader } from '@/features/courseDetail/CourseDetailHeader'
import { CourseDetailSkeleton } from '@/features/courseDetail/CourseDetailSkeleton'
import {
  selectCourseSessions,
  selectMaterials,
  selectUpcomingAssessments,
} from '@/features/courseDetail/courseDetailSelectors'
import { CourseOverviewCard } from '@/features/courseDetail/CourseOverviewCard'
import { MaterialsCard } from '@/features/courseDetail/MaterialsCard'
import { CourseFormModal } from '@/features/courses/CourseFormModal'
import { StudyActivityCard } from '@/features/courseDetail/StudyActivityCard'
import { useCourseDetailData } from '@/features/courseDetail/useCourseDetailData'
import { useNow } from '@/hooks/useNow'
import { queueToast, useToast } from '@/hooks/useToast'
import { ROUTES } from '@/routes/paths'
import { deleteCourse, getCourseDeletionImpact, getCourses, updateCourse } from '@/services/courseService'
import type { Course } from '@/types'
import {
  buildCourseLookup,
  courseDeletionLines,
  isMoodleCourse,
  MOODLE_COURSE_UNDELETABLE,
  type CourseDeletionImpact,
  type CourseInput,
} from '@/lib/courses'
import { selectCourseWeek } from '@/lib/courseWeek'

/**
 * One course (route `/courses/:courseId`). A single page for every course:
 * the course ID from the URL decides which data is loaded.
 */
export default function CourseDetailPage() {
  const { courseId = '' } = useParams()
  const now = useNow()
  const { state, replaceCourse } = useCourseDetailData(courseId)
  const navigate = useNavigate()
  const { toast, showToast, dismissToast } = useToast()
  /** Edit course: the student's courses (for the duplicate-code check), loaded when it opens. */
  const [editing, setEditing] = useState<{ courses: Course[]; focusWeeklyGoal: boolean } | null>(null)
  /** Delete course: what it would remove, loaded when the dialog opens. */
  const [deleting, setDeleting] = useState<CourseDeletionImpact | null>(null)
  const [opening, setOpening] = useState<'edit' | 'target' | 'delete' | null>(null)

  /** "Edit course", or "Set a weekly target" (the same form, with that field focused). */
  const openEdit = async (from: 'edit' | 'target') => {
    setOpening(from)
    try {
      setEditing({ courses: await getCourses(), focusWeeklyGoal: from === 'target' })
    } catch {
      showToast({ tone: 'danger', message: 'This course could not be opened for editing. Please try again.' })
    } finally {
      setOpening(null)
    }
  }
  const openDelete = async (course: Course) => {
    setOpening('delete')
    try {
      setDeleting(await getCourseDeletionImpact(course.id))
    } catch {
      showToast({ tone: 'danger', message: 'This course could not be deleted. Please try again.' })
    } finally {
      setOpening(null)
    }
  }
  const saveCourse = async (course: Course, input: CourseInput) => {
    replaceCourse(await updateCourse(course.id, input), input.weeklyGoalHours)
    setEditing(null)
    showToast({ tone: 'success', message: 'Course saved.' })
  }
  const confirmDelete = async (course: Course) => {
    try {
      await deleteCourse(course.id)
    } catch (caught) {
      setDeleting(null)
      const message = caught instanceof Error && caught.message === MOODLE_COURSE_UNDELETABLE ? caught.message : 'This course could not be deleted. Please try again.'
      showToast({ tone: 'danger', message })
      return
    }
    queueToast({ tone: 'success', message: `${course.code} deleted.` })
    navigate(ROUTES.COURSES, { replace: true })
  }

  const view = useMemo(() => {
    if (state.status !== 'ready') return null
    const { course, progress, sessions, assignments, projects, exams, materials } = state.data
    // Same calculation as the Overview and My Courses, so all three pages agree
    const [week] = selectCourseWeek(
      progress ? [progress] : [],
      sessions,
      assignments,
      projects,
      exams,
      buildCourseLookup([course]),
      now,
      true, // without a weekly target the card still shows the next deadline (D-064)
    )
    return {
      week,
      assessments: selectUpcomingAssessments(assignments, projects, exams, now),
      sessions: selectCourseSessions(sessions),
      materials: selectMaterials(materials),
    }
  }, [state, now])

  if (state.status === 'loading') return <CourseDetailSkeleton />

  if (state.status === 'not_found' || state.status === 'error') {
    const notFound = state.status === 'not_found'
    return (
      <>
        <PageHeader title={notFound ? 'Course not found' : 'Something went wrong'} />
        <Card>
          <EmptyState
            icon={notFound ? SearchX : CircleAlert}
            title={notFound ? 'We couldn’t find this course' : 'This course could not be loaded'}
            description={notFound ? 'It may have been removed from your enrolled courses.' : state.message}
          />
          <div className="flex justify-center pb-2">
            <TextLink to={ROUTES.COURSES}>Back to My Courses</TextLink>
          </div>
        </Card>
      </>
    )
  }

  if (!view) return null
  const { course } = state.data
  const deletionLines = deleting ? courseDeletionLines(deleting) : []

  return (
    <>
      <CourseDetailHeader
        course={course}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} loading={opening === 'edit'} onClick={() => openEdit('edit')}>
              Edit course
            </Button>
            {/* Moodle courses come and go with Moodle (D-030) */}
            {!isMoodleCourse(course) && (
              <Button variant="secondary" icon={Trash2} loading={opening === 'delete'} onClick={() => openDelete(course)}>
                Delete course
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-4 lg:space-y-6">
        {view.week && (
          <CourseOverviewCard course={course} item={view.week} onSetTarget={() => openEdit('target')} openingTarget={opening === 'target'} />
        )}

        {/* Assessments + activity on the left (wider), materials on the right; stacked below `lg` */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6">
          <div className="space-y-4 lg:col-span-3 lg:space-y-6">
            <AssessmentsCard items={view.assessments} />
            <StudyActivityCard sessions={view.sessions} now={now} />
          </div>
          <MaterialsCard courseId={course.id} materials={view.materials} className="lg:col-span-2 lg:self-start" />
        </div>
      </div>

      {editing && (
        <CourseFormModal
          open
          onClose={() => setEditing(null)}
          courses={editing.courses}
          course={course}
          weeklyGoalHours={state.data.progress?.weeklyGoalHours}
          focusWeeklyGoal={editing.focusWeeklyGoal}
          onSubmit={(input) => saveCourse(course, input)}
        />
      )}
      <ConfirmModal
        open={deleting !== null}
        title={`Delete ${course.code}?`}
        confirmLabel="Delete course"
        confirmVariant="danger"
        onCancel={() => setDeleting(null)}
        onConfirm={() => confirmDelete(course)}
      >
        {deletionLines.length > 0 ? (
          <>
            <p>This also deletes everything that belongs to it:</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {deletionLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </>
        ) : (
          <p>Nothing else belongs to this course yet.</p>
        )}
        {deleting !== null && deleting.conversations > 0 && (
          <p>
            {deleting.conversations === 1 ? '1 AI Assistant conversation stays' : `${deleting.conversations} AI Assistant conversations stay`}, without the course.
          </p>
        )}
        <p>This can’t be undone.</p>
      </ConfirmModal>
      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
