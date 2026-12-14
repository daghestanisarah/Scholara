import { describe, expect, it } from 'vitest'
import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import {
  complexityFromDifficulty,
  courseLevel,
  courseWorkload,
  effectiveEstimate,
  estimateMaterial,
  formatEstimate,
  formatSessionLength,
  plannedComplexity,
  plannedMinutes,
  rateDifficulty,
  sessionSplit,
  workloadText,
  type EstimateInput,
} from '@/lib/materialEstimate'
import type { CourseMaterial, MaterialAnalysis } from '@/types'

const ANALYZED = '2026-12-09T07:00:00.000Z'
const slides = (count: number, title = 'Week 10: Heaps', courseCode = 'CS301'): EstimateInput => ({
  type: 'slides',
  title,
  courseCode,
  length: { unit: 'slides', count, source: 'counted' },
})

function material(analysis: Partial<MaterialAnalysis> | undefined, extra: Partial<CourseMaterial> = {}): CourseMaterial {
  return {
    id: 'm1', kind: 'file', courseId: 'c1', title: 'Material', type: 'slides', fileName: 'm.pdf', fileType: 'pdf',
    fileSizeKb: 100, uploadedAt: ANALYZED, source: 'upload',
    ...(analysis && {
      analysis: {
        difficulty: 4, complexity: 'medium', estimatedMinutes: 120, reasons: [], confidence: 'medium',
        analyzedAt: ANALYZED, demo: true, ...analysis,
      },
    }),
    ...extra,
  } as CourseMaterial
}

describe('difficulty', () => {
  it('course level from the code', () => {
    expect(courseLevel('CS301')).toBe(3)
    expect(courseLevel('MATH250')).toBe(2)
    expect(courseLevel('ENG1010')).toBe(1)
    expect(courseLevel('Seminar')).toBeNull()
    expect(courseLevel(undefined)).toBeNull()
  })
  it('bands: 1–3 Low, 4–6 Medium, 7–10 High', () => {
    expect([1, 3, 4, 6, 7, 10].map(complexityFromDifficulty)).toEqual(['low', 'low', 'medium', 'medium', 'high', 'high'])
  })
  it('base per type + 0.5 per level above the first', () => {
    expect(rateDifficulty({ type: 'slides', title: 'Heaps', courseCode: 'CS101' }).difficulty).toBe(3)
    expect(rateDifficulty({ type: 'slides', title: 'Heaps', courseCode: 'CS301' }).difficulty).toBe(4)
    expect(rateDifficulty({ type: 'notes', title: 'My notes', courseCode: 'CS101' }).difficulty).toBe(2)
    expect(rateDifficulty({ type: 'reading', title: 'Text', courseCode: 'MATH250' }).difficulty).toBe(5) // 4.5 rounds up
    expect(rateDifficulty({ type: 'past_exam', title: 'Exam', courseCode: 'CS401' }).difficulty).toBe(6) // 4 + 1.5 = 5.5
    expect(rateDifficulty({ type: 'slides', title: 'Heaps', courseCode: 'CS901' }).difficulty).toBe(5) // level capped at 4
  })
  it('one hard topic adds 3 (several don\'t add up); a descriptive topic takes 1 off', () => {
    const hard = rateDifficulty({ type: 'slides', title: 'Dynamic Programming I', courseCode: 'CS301' })
    expect(hard).toMatchObject({ difficulty: 7, hardTopic: 'dynamic programming' })
    expect(rateDifficulty({ type: 'slides', title: 'Proofs by induction and recursion', courseCode: 'CS301' }).difficulty).toBe(7)
    expect(rateDifficulty({ type: 'slides', title: 'Requirements Engineering', courseCode: 'CS340' })).toMatchObject({ difficulty: 3, lightTopic: 'requirements' })
    // A hard topic wins over a descriptive word in the same title
    expect(rateDifficulty({ type: 'slides', title: 'Introduction to NP-completeness', courseCode: 'CS301' }).lightTopic).toBeUndefined()
  })
  it('keywords: eigen, BCNF / normalization, big-O; generic words like "algorithm" are not hard', () => {
    for (const title of ['Eigenvalues and Eigenvectors', 'Normalization (1NF to BCNF)', 'Big-O notation', 'Deadlocks'])
      expect(rateDifficulty({ type: 'slides', title }).hardTopic, title).toBeDefined()
    for (const title of ['Graph Algorithms', 'Routing Algorithms', 'Matrices'])
      expect(rateDifficulty({ type: 'slides', title }).hardTopic, title).toBeUndefined()
  })
  it('stays within 1–10', () => {
    expect(rateDifficulty({ type: 'notes', title: 'Course overview' }).difficulty).toBe(1)
    expect(rateDifficulty({ type: 'past_exam', title: 'Proofs', courseCode: 'MATH499' }).difficulty).toBe(9)
  })
})

describe('the estimate', () => {
  it('slides: count × 3 min × (0.6 + 0.08 × difficulty), to 15 min', () => {
    // 42 × 3 × 0.92 = 115.9 → 120
    expect(estimateMaterial(slides(42), ANALYZED)).toMatchObject({ slides: 42, difficulty: 4, complexity: 'medium', estimatedMinutes: 120 })
  })
  it('minutes per unit by type: reading 8, lab sheet 12, past exam 15, notes 4', () => {
    const pages = (type: EstimateInput['type'], count: number) =>
      estimateMaterial({ type, title: 'X', courseCode: 'CS101', length: { unit: 'pages', count, source: 'counted' } }, ANALYZED)
    expect(pages('reading', 10).estimatedMinutes).toBe(75) // 10 × 8 × 0.92 = 73.6
    expect(pages('lab_sheet', 5).estimatedMinutes).toBe(60) // 5 × 12 × 0.92 = 55.2
    expect(pages('past_exam', 4).estimatedMinutes).toBe(60) // 4 × 15 × 0.92 = 55.2
    expect(pages('notes', 10).estimatedMinutes).toBe(30) // 10 × 4 × 0.76 = 30.4
  })
  it('at least 15 minutes', () => expect(estimateMaterial(slides(1), ANALYZED).estimatedMinutes).toBe(15))
  it('links: one sitting of 30 min × the factor, confidence low', () => {
    const link = estimateMaterial({ type: 'reading', title: 'Article', courseCode: 'CS301', length: null }, ANALYZED)
    expect(link).toMatchObject({ estimatedMinutes: 30, confidence: 'low', demo: true })
    expect(link.reasons[0]).toBe('Length unknown for links: about one sitting')
  })
  it('confidence: medium when the length was read, low when guessed from the file size; never high in the demo', () => {
    expect(estimateMaterial(slides(10), ANALYZED).confidence).toBe('medium')
    expect(estimateMaterial({ ...slides(10), length: { unit: 'slides', count: 10, source: 'file_size' } }, ANALYZED).confidence).toBe('low')
  })
  it('2–4 plain reasons, phrased as estimates', () => {
    const analysis = estimateMaterial(slides(48, 'Week 11: Dynamic Programming I'), ANALYZED)
    expect(analysis.reasons).toEqual([
      '48 slides',
      'Covers dynamic programming, which most students find hard',
      'Level 300 course',
      'About 3 min per slide to understand',
    ])
    const guessed = estimateMaterial({ ...slides(20), length: { unit: 'pages', count: 20, source: 'file_size' } }, ANALYZED)
    expect(guessed.reasons[0]).toBe('About 20 pages, estimated from the file size')
    const note = estimateMaterial(
      { type: 'notes', title: 'My notes', length: { unit: 'pages', count: 2, source: 'words', words: 480 } },
      ANALYZED,
    )
    expect(note.reasons).toHaveLength(2)
    expect(note.reasons[0]).toBe('About 2 pages (480 words)')
  })
  it('keeps chapters, sections and at most 5 topics', () => {
    const analysis = estimateMaterial({ ...slides(10), chapters: 2, sections: 3, topics: ['a', 'b', 'c', 'd', 'e', 'f'] }, ANALYZED)
    expect(analysis).toMatchObject({ chapters: 2, sections: 3, topics: ['a', 'b', 'c', 'd', 'e'] })
  })
})

describe('mock materials: difficulty distribution (D-042)', () => {
  it('about a quarter Low, half Medium, a quarter High; High only for genuinely hard topics', () => {
    const byLevel = { low: [] as string[], medium: [] as string[], high: [] as string[] }
    for (const item of mockCourseMaterials) byLevel[item.analysis!.complexity].push(item.title)
    expect(byLevel.low).toEqual(['Graph Algorithms Cheat Sheet', 'Week 8: Requirements Engineering', 'Week 10: UML Class and Sequence Diagrams'])
    expect(byLevel.high).toEqual(['Week 11: Dynamic Programming I', 'Week 10: Normalization (1NF to BCNF)', 'Week 10: Eigenvalues and Eigenvectors'])
    expect(byLevel.medium).toHaveLength(6)
  })
  it('every mock material is estimated, with demo marked', () => {
    expect(mockCourseMaterials.every((item) => item.analysis?.demo === true)).toBe(true)
  })
  it('pinned estimates (minutes)', () => {
    expect(Object.fromEntries(mockCourseMaterials.map((item) => [item.id, item.analysis!.estimatedMinutes]))).toEqual({
      'mat-cs301-w9-notes': 15,
      'mat-cs301-w10-slides': 120,
      'mat-cs301-w11-slides': 165,
      'mat-cs315-w9-slides': 90,
      'mat-cs315-w10-slides': 135,
      'mat-cs315-past-mid': 120,
      'mat-cs340-w8-slides': 75,
      'mat-cs340-w10-slides': 90,
      'mat-cs360-w10-slides': 105,
      'mat-cs360-w11-lab': 75,
      'mat-math250-w9-reading': 225,
      'mat-math250-w10-slides': 105,
    })
  })
})

describe('effective values: the student\'s edit wins', () => {
  it('null without an analysis', () => expect(effectiveEstimate(material(undefined))).toBeNull())
  it('the analysis when nothing was edited', () => {
    expect(effectiveEstimate(material({ chapters: 3 }))).toMatchObject({ complexity: 'medium', estimatedMinutes: 120, chapters: 3, edited: false })
  })
  it('each edited field on its own', () => {
    const edit = (estimateOverride: CourseMaterial['estimateOverride']) => effectiveEstimate(material({ chapters: 3 }, { estimateOverride }))
    expect(edit({ estimatedMinutes: 240, editedAt: ANALYZED })).toMatchObject({ estimatedMinutes: 240, complexity: 'medium', chapters: 3, edited: true })
    expect(edit({ complexity: 'high', editedAt: ANALYZED })).toMatchObject({ estimatedMinutes: 120, complexity: 'high', edited: true })
    expect(edit({ chapters: 5, editedAt: ANALYZED })).toMatchObject({ chapters: 5, edited: true })
    expect(edit({ editedAt: ANALYZED })?.edited).toBe(false)
  })
  it('difficulty: kept when the band is the same, the band\'s middle when the student moves it', () => {
    const base = { difficulty: 6, complexity: 'medium' as const }
    expect(effectiveEstimate(material(base))?.difficulty).toBe(6)
    expect(effectiveEstimate(material(base, { estimateOverride: { complexity: 'medium', editedAt: ANALYZED } }))?.difficulty).toBe(6)
    expect(effectiveEstimate(material(base, { estimateOverride: { complexity: 'high', editedAt: ANALYZED } }))?.difficulty).toBe(8)
    expect(effectiveEstimate(material(base, { estimateOverride: { complexity: 'low', editedAt: ANALYZED } }))?.difficulty).toBe(2)
  })
})

describe('the Study Planner follows the estimate unless the student set their own time', () => {
  it('no planner time → the effective estimate (edits flow through)', () => {
    const item = material({}, { studyPlan: { addedAt: ANALYZED }, estimateOverride: { estimatedMinutes: 300, editedAt: ANALYZED } })
    expect(plannedMinutes(item)).toBe(300)
    expect(plannedComplexity(item)).toBe('medium')
  })
  it('the student\'s own planner values win', () => {
    const item = material({}, { studyPlan: { estimatedMinutes: 45, complexity: 'low', addedAt: ANALYZED } })
    expect(plannedMinutes(item)).toBe(45)
    expect(plannedComplexity(item)).toBe('low')
  })
  it('nothing when there is neither', () => expect(plannedMinutes(material(undefined))).toBeUndefined())
})

describe('text', () => {
  it('formatEstimate: half hours from an hour, 15-minute steps below', () => {
    expect(formatEstimate(150)).toEqual({ short: '~2.5 h', spoken: 'about 2 and a half hours' })
    expect(formatEstimate(165)).toEqual({ short: '~3 h', spoken: 'about 3 hours' })
    expect(formatEstimate(60)).toEqual({ short: '~1 h', spoken: 'about 1 hour' })
    expect(formatEstimate(90)).toEqual({ short: '~1.5 h', spoken: 'about 1 and a half hours' })
    expect(formatEstimate(45)).toEqual({ short: '~45 min', spoken: 'about 45 minutes' })
    expect(formatEstimate(5)).toEqual({ short: '~15 min', spoken: 'about 15 minutes' })
  })
  it('formatSessionLength', () => {
    expect([45, 60, 75, 90, 120].map(formatSessionLength)).toEqual(['45 min', '1 h', '1 h 15 min', '1.5 h', '2 h'])
  })
  it('sessionSplit: by the longest session', () => {
    expect(sessionSplit(180, 90)).toEqual({ count: 2, sessionMinutes: 90, text: 'About 3 h: plan 2 sessions of 1.5 h' })
    expect(sessionSplit(150, 90)).toEqual({ count: 2, sessionMinutes: 75, text: 'About 2.5 h: plan 2 sessions of 1 h 15 min' })
    expect(sessionSplit(225, 90)).toEqual({ count: 3, sessionMinutes: 75, text: 'About 4 h: plan 3 sessions of 1 h 15 min' })
    expect(sessionSplit(60, 90)).toEqual({ count: 1, sessionMinutes: 60, text: 'About 1 h: one session is enough' })
    expect(sessionSplit(90, 90).count).toBe(1)
  })
  it('course workload: sum of effective estimates, high count, not-yet-estimated', () => {
    const items = [
      material({ estimatedMinutes: 600 }),
      material({ estimatedMinutes: 120, complexity: 'high', difficulty: 7 }),
      material({}, { estimateOverride: { complexity: 'high', estimatedMinutes: 120, editedAt: ANALYZED } }),
      material(undefined),
    ]
    const workload = courseWorkload(items)
    expect(workload).toEqual({ minutes: 840, highCount: 2, unestimated: 1 })
    expect(workloadText(workload)).toBe('About 14 h of material · 2 high-complexity')
    expect(workloadText({ minutes: 45, highCount: 0, unestimated: 0 })).toBe('About 45 min of material')
    expect(workloadText({ minutes: 0, highCount: 0, unestimated: 2 })).toBeNull()
  })
})
