/**
 * Display labels for record types, shared by every page that lists assignments, exams,
 * study sessions or materials (moved out of the feature folders, D-035).
 */
import type { AssignmentType, Exam, MaterialType, StudySession } from '@/types'

export const ASSIGNMENT_TYPE_LABEL: Record<AssignmentType, string> = {
  homework: 'Homework',
  problem_set: 'Problem set',
  lab: 'Lab',
  report: 'Report',
  quiz: 'Quiz',
}

export const EXAM_TYPE_LABEL: Record<Exam['type'], string> = {
  quiz: 'Quiz',
  midterm: 'Midterm exam',
  final: 'Final exam',
}

export const SESSION_TYPE_LABEL: Record<StudySession['type'], string> = {
  lecture_review: 'Lecture review',
  assignment_work: 'Assignment work',
  project_work: 'Project work',
  exam_prep: 'Exam prep',
  reading: 'Reading',
  other: 'Study',
}

export const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  slides: 'Lecture slides',
  notes: 'Notes',
  reading: 'Reading',
  lab_sheet: 'Lab sheet',
  past_exam: 'Past exam',
}
