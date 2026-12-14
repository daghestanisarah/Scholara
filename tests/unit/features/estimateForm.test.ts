import { describe, expect, it } from 'vitest'
import { estimateFormValues, overrideFromForm, validateEstimateForm } from '@/features/materials/estimateForm'
import type { MaterialAnalysis } from '@/types'

const analysis: MaterialAnalysis = {
  difficulty: 4, complexity: 'medium', estimatedMinutes: 120, chapters: 3, reasons: [], confidence: 'medium',
  analyzedAt: '2026-12-09T07:00:00.000Z', demo: true,
}

describe('estimate form', () => {
  it('starts from the values in use, hours as a number', () => {
    expect(estimateFormValues({ complexity: 'high', difficulty: 8, estimatedMinutes: 165, chapters: 2, edited: true, analysis }))
      .toEqual({ complexity: 'high', hours: '2.75', chapters: '2' })
    expect(estimateFormValues({ complexity: 'low', difficulty: 2, estimatedMinutes: 60, edited: false, analysis }).chapters).toBe('')
  })
  it('hours 0.25–40 (a comma works), chapters a whole number 0–99 or empty', () => {
    expect(validateEstimateForm({ complexity: 'low', hours: '2,5', chapters: '' })).toEqual({})
    expect(validateEstimateForm({ complexity: 'low', hours: '', chapters: '' }).hours).toBe('Enter the study time in hours.')
    for (const hours of ['0.1', '41', 'abc'])
      expect(validateEstimateForm({ complexity: 'low', hours, chapters: '' }).hours).toBe('Enter between 0.25 and 40 hours.')
    for (const chapters of ['1.5', '-1', '100'])
      expect(validateEstimateForm({ complexity: 'low', hours: '1', chapters }).chapters).toBeDefined()
  })
  it('stores only what differs from the estimate, hours in 15-minute steps; nothing → null', () => {
    expect(overrideFromForm({ complexity: 'medium', hours: '2', chapters: '3' }, analysis)).toBeNull()
    expect(overrideFromForm({ complexity: 'high', hours: '2', chapters: '3' }, analysis)).toEqual({ complexity: 'high' })
    expect(overrideFromForm({ complexity: 'medium', hours: '3.6', chapters: '' }, analysis)).toEqual({ estimatedMinutes: 210 })
    expect(overrideFromForm({ complexity: 'medium', hours: '2', chapters: '5' }, analysis)).toEqual({ chapters: 5 })
  })
})
