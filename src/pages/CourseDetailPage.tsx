import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BookOpen, SearchX } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { TextLink } from '@/components/ui/TextLink'
import { ROUTES } from '@/routes/paths'
import { getCourseById } from '@/services/courseService'
import type { Course } from '@/types'

/**
 * One course under My Courses (route `/courses/:courseId`).
 * Temporary placeholder: shows the course name so links from the Overview
 * land somewhere meaningful. Expand when the My Courses section is built.
 */
export default function CourseDetailPage() {
  const { courseId = '' } = useParams()
  // undefined = still loading, null = no course with this ID
  const [course, setCourse] = useState<Course | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    getCourseById(courseId).then((result) => {
      if (!cancelled) setCourse(result ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [courseId])

  if (course === undefined) {
    return <div aria-busy="true" aria-label="Loading course" className="h-8 w-72 rounded bg-line" />
  }

  if (course === null) {
    return (
      <>
        <PageHeader title="Course not found" />
        <Card>
          <EmptyState icon={SearchX} title="We couldn’t find this course" description="It may have been removed from your enrolled courses." />
          <div className="flex justify-center pb-2">
            <TextLink to={ROUTES.COURSES}>Back to My Courses</TextLink>
          </div>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader eyebrow={course.code} title={course.title} description={course.instructor} />
      <Card>
        <EmptyState
          icon={BookOpen}
          title="Course details are coming soon"
          description="Assignments, materials, exams and study progress for this course will appear here."
        />
        <div className="flex justify-center pb-2">
          <TextLink to={ROUTES.COURSES}>Back to My Courses</TextLink>
        </div>
      </Card>
    </>
  )
}
