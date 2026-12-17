/** The assignment form: every demo item opens and saves (none is read-only, D-066), and the grade fields. */
import { describe, expect, it } from 'vitest'
import { mockAssignments } from '@/data/mock/assignments'
import { mockCourses } from '@/data/mock/courses'
import { mockExams } from '@/data/mock/exams'
import { mockProjects } from '@/data/mock/projects'
import {
  EMPTY_FORM, toAssessmentChanges, toAssessmentInput, validateAssignmentForm, valuesFromItem, type AssignmentFormValues,
} from '@/features/assignments/assignmentForm'
import { toAssessmentItems } from '@/lib/assessments'
import { at, assignment, exam } from '../factories'

const now = new Date(at(2026, 12, 9, 9))

describe('every demo item in the edit form', () => {
  const demoNow = new Date() // the mock data is built around the day the tests run
  it.each(toAssessmentItems(mockAssignments, mockProjects, mockExams, mockCourses, demoNow).map((item) => [item.title, item] as const))(
    '%s: valid as it is, and saving it unchanged changes nothing',
    (_title, item) => {
      const values = valuesFromItem(item)
      expect(validateAssignmentForm(values, { now: demoNow, original: values })).toEqual({})
      const { grade, ...details } = toAssessmentChanges(values)
      const { record } = item.source
      expect(record).toMatchObject(JSON.parse(JSON.stringify({ ...details, kind: undefined })))
      expect(grade).toEqual(record.grade === undefined ? null : { grade: record.grade, maxGrade: record.maxGrade })
    },
  )
})

describe('the grade fields', () => {
  const [item] = toAssessmentItems([assignment({ dueDate: at(2026, 12, 1, 23, 59) })], [], [], [], now)
  const original = valuesFromItem(item!)
  const errors = (changes: Partial<AssignmentFormValues>, from = original) => {
    const { grade, maxGrade } = validateAssignmentForm({ ...from, ...changes }, { now, original: from })
    return [grade, maxGrade]
  }

  it('are empty without a grade, even though the item knows its "out of"', () => {
    expect(original).toMatchObject({ grade: '', maxGrade: '' })
    expect(toAssessmentChanges(original).grade).toBeNull()
  })

  it('accept decimals, also with a comma, 0 and full marks', () => {
    for (const [grade, maxGrade] of [['17.5', '20'], ['17,5', '20'], ['0', '10'], ['10', '10']]) {
      expect(errors({ grade, maxGrade })).toEqual([undefined, undefined])
    }
    expect(toAssessmentChanges({ ...original, grade: '17,5', maxGrade: '20' }).grade).toEqual({ grade: 17.5, maxGrade: 20 })
  })

  it.each<[string, Partial<AssignmentFormValues>, (string | undefined)[]]>([
    ['a grade alone', { grade: '17' }, [undefined, 'Enter what the grade is out of.']],
    ['“Out of” alone', { maxGrade: '20' }, ['Enter the grade, or clear “Out of” too.', undefined]],
    ['“Out of” 0', { grade: '0', maxGrade: '0' }, [undefined, 'Enter a number above 0.']],
    ['a grade above “Out of”', { grade: '20.5', maxGrade: '20' }, ['The grade can’t be more than “Out of”.', undefined]],
    ['a negative grade', { grade: '-1', maxGrade: '20' }, ['Enter a number, 0 or more, e.g. 17.5.', undefined]],
  ])('explain %s next to the field', (_name, changes, expected) => {
    const [grade, maxGrade] = errors(changes)
    expect(maxGrade).toBe(expected[1])
    expect(grade).toBe(expected[0])
  })

  it('a graded exam can’t move to a later day with its grade', () => {
    const [past] = toAssessmentItems([], [], [exam({ date: at(2026, 12, 1, 10), grade: 17, maxGrade: 20 })], [], now)
    const saved = valuesFromItem(past!)
    expect(saved).toMatchObject({ grade: '17', maxGrade: '20' })
    expect(errors({}, saved)).toEqual([undefined, undefined])
    expect(errors({ dueDate: '2026-12-20' }, saved)[0]).toContain('isn’t over yet')
    expect(errors({ dueDate: '2026-12-20', grade: '', maxGrade: '' }, saved)).toEqual([undefined, undefined])
  })

  it('a new item is sent without a grade', () => {
    const values: AssignmentFormValues = { ...EMPTY_FORM, title: 'Lab', courseId: 'c1', type: 'lab', dueDate: '2026-12-20', complexity: 'low' }
    expect(toAssessmentInput(values)).not.toHaveProperty('grade')
  })
})
