import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNow } from '@/hooks/useNow'
import { getAcademicCalendar } from '@/services/academicCalendarService'
import { getAssignments } from '@/services/assignmentService'
import { getCourseMaterials } from '@/services/courseMaterialService'
import { getConversations } from '@/services/conversationService'
import { getCourses } from '@/services/courseService'
import { onDataChange } from '@/services/dataChanges'
import { getExams } from '@/services/examService'
import { getProjects } from '@/services/projectService'
import { getStudySessions } from '@/services/studySessionService'
import { buildSearchIndex, type SearchData, type SearchIndex } from './searchEntries'

/**
 * The top-bar search's data (D-029), loaded through the services when `load()` is called: the
 * first time the field is focused and again on every later focus, so items the student added
 * since show up. Once loaded, it also reloads after every save anywhere in the app (`onDataChange`,
 * D-060), so an added, edited or deleted course, assignment, project or exam is found (or gone) without
 * a reload. Earlier results stay available while it reloads.
 */
export function useSearchIndex(): { index: SearchIndex | null; failed: boolean; load: () => void } {
  const now = useNow()
  const [data, setData] = useState<SearchData | null>(null)
  const [failed, setFailed] = useState(false)
  const latestRequest = useRef(0)

  const load = useCallback(() => {
    const request = ++latestRequest.current
    Promise.all([
      getCourses(),
      getAssignments(),
      getProjects(),
      getExams(),
      getCourseMaterials(),
      getConversations(),
      getAcademicCalendar(),
      getStudySessions(),
    ])
      .then(([courses, assignments, projects, exams, materials, conversations, calendar, sessions]) => {
        if (request !== latestRequest.current) return
        setData({ courses, assignments, projects, exams, materials, conversations, events: calendar?.events ?? [], sessions })
        setFailed(false)
      })
      .catch(() => {
        if (request === latestRequest.current) setFailed(true)
      })
  }, [])

  // Only an index that was loaded is kept up to date (nothing is fetched before the first focus)
  useEffect(() => onDataChange(() => {
    if (latestRequest.current > 0) load()
  }), [load])

  const index = useMemo(() => (data ? buildSearchIndex(data, now) : null), [data, now])
  return { index, failed, load }
}
