import { useCallback, useMemo, useRef, useState } from 'react'
import { useNow } from '@/hooks/useNow'
import { getAcademicCalendar } from '@/services/academicCalendarService'
import { getAssignments } from '@/services/assignmentService'
import { getCourseMaterials } from '@/services/courseMaterialService'
import { getConversations } from '@/services/conversationService'
import { getCourses } from '@/services/courseService'
import { getExams } from '@/services/examService'
import { getProjects } from '@/services/projectService'
import { getStudySessions } from '@/services/studySessionService'
import { buildSearchIndex, type SearchData, type SearchIndex } from './searchEntries'

/**
 * The top-bar search's data (D-029), loaded through the services when `load()` is called: the
 * first time the field is focused and again on every later focus, so items the student added
 * since show up. Earlier results stay available while it reloads.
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

  const index = useMemo(() => (data ? buildSearchIndex(data, now) : null), [data, now])
  return { index, failed, load }
}
