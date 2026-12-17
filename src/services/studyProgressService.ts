import { mockStudyProgress } from '@/data/mock/studyProgress'
import type { ID, StudyProgress } from '@/types'
import { IS_SUPABASE } from './dataSource'
import { mockResponse } from './mockApi'
import { supabaseStudyProgressService } from './supabase/studyProgressService'

/** Per-course study progress (read only; the course service saves the weekly target, D-064); each data source implements both functions (D-053, D-060). */
export interface StudyProgressService {
  /** One record per course that has a weekly goal, in the order of the courses. */
  getStudyProgress(): Promise<StudyProgress[]>
  /** Undefined when the course has no record yet. */
  getStudyProgressByCourse(courseId: ID): Promise<StudyProgress | undefined>
}

const mockStudyProgressService: StudyProgressService = {
  getStudyProgress() {
    return mockResponse(mockStudyProgress)
  },

  getStudyProgressByCourse(courseId) {
    return mockResponse(mockStudyProgress.find((progress) => progress.courseId === courseId))
  },
}

export const { getStudyProgress, getStudyProgressByCourse }: StudyProgressService = IS_SUPABASE
  ? supabaseStudyProgressService
  : mockStudyProgressService
