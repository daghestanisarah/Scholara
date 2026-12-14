import { describe, expect, it } from 'vitest'
import { defaultSessionMinutes, selectPlannerItems, type PlannerSources } from '@/features/planner/plannerSelectors'
import type { CourseMaterial } from '@/types'
import { NOW } from '../../now'

const ANALYZED = '2026-12-09T07:00:00.000Z'
const material = (extra: Partial<CourseMaterial>): CourseMaterial =>
  ({
    id: 'm1', kind: 'file', courseId: 'c1', title: 'Slides', type: 'slides', fileName: 'm.pdf', fileType: 'pdf',
    fileSizeKb: 100, uploadedAt: ANALYZED, source: 'upload', studyPlan: { addedAt: ANALYZED },
    analysis: { difficulty: 7, complexity: 'high', estimatedMinutes: 165, reasons: [], confidence: 'medium', analyzedAt: ANALYZED, demo: true },
    ...extra,
  }) as CourseMaterial

const sources = (materials: CourseMaterial[]): PlannerSources => ({ materials, assignments: [], projects: [], exams: [], tasks: [], sessions: [] })

describe('To Schedule items from materials (D-041)', () => {
  it('follow the effective estimate and split it by the longest session', () => {
    const [item] = selectPlannerItems(sources([material({})]), NOW, { maxSessionMinutes: 90 })
    expect(item).toMatchObject({ estimatedMinutes: 165, complexity: 'high' })
    expect(item.split?.text).toBe('About 3 h: plan 2 sessions of 1.5 h')
    expect(defaultSessionMinutes(item)).toBe(90)
  })
  it('an edited estimate flows through; the student\'s own planner time wins', () => {
    const edited = material({ estimateOverride: { estimatedMinutes: 60, complexity: 'low', editedAt: ANALYZED } })
    expect(selectPlannerItems(sources([edited]), NOW, { maxSessionMinutes: 90 })[0]).toMatchObject({ estimatedMinutes: 60, complexity: 'low' })
    const own = material({ studyPlan: { estimatedMinutes: 45, complexity: 'medium', addedAt: ANALYZED } })
    const [item] = selectPlannerItems(sources([own]), NOW, { maxSessionMinutes: 90 })
    expect(item).toMatchObject({ estimatedMinutes: 45, complexity: 'medium' })
    expect(defaultSessionMinutes(item)).toBe(45)
  })
  it('without the longest-session preference: the old rule (estimate capped at 2 h)', () => {
    const [item] = selectPlannerItems(sources([material({})]), NOW)
    expect(item.split).toBeUndefined()
    expect(defaultSessionMinutes(item)).toBe(120)
  })
})
