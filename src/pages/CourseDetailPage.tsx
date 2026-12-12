import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { CircleAlert, SearchX } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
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
import { StudyActivityCard } from '@/features/courseDetail/StudyActivityCard'
import { useCourseDetailData } from '@/features/courseDetail/useCourseDetailData'
import { useNow } from '@/hooks/useNow'
import { ROUTES } from '@/routes/paths'
import { buildCourseLookup } from '@/lib/courses'
import { selectCourseWeek } from '@/lib/courseWeek'

/**
 * One course (route `/courses/:courseId`). A single page for every course:
 * the course ID from the URL decides which data is loaded.
 */
export default function CourseDetailPage() {
  const { courseId = '' } = useParams()
  const now = useNow()
  const state = useCourseDetailData(courseId)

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

  return (
    <>
      <CourseDetailHeader course={course} />

      <div className="space-y-4 lg:space-y-6">
        <CourseOverviewCard course={course} item={view.week} />

        {/* Assessments + activity on the left (wider), materials on the right; stacked below `lg` */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6">
          <div className="space-y-4 lg:col-span-3 lg:space-y-6">
            <AssessmentsCard items={view.assessments} />
            <StudyActivityCard sessions={view.sessions} now={now} />
          </div>
          <MaterialsCard courseId={course.id} materials={view.materials} className="lg:col-span-2 lg:self-start" />
        </div>
      </div>
    </>
  )
}
