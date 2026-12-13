import { describe, expect, it } from 'vitest'
import {
  clampPercent, countdownTone, formatHours, isOpenTask, isOverdue, linkedSessionsText, pluralize, spellCount, toPercent,
} from '@/lib/academics'

describe('countdownTone', () => {
  it('is red only when overdue, amber when due today or tomorrow, otherwise none', () => {
    expect(countdownTone(-1)).toBe('danger')
    expect(countdownTone(0)).toBe('warning')
    expect(countdownTone(1)).toBe('warning')
    expect(countdownTone(2)).toBe('none')
    expect(countdownTone(30)).toBe('none')
  })
  it('follows an explicit overdue flag (due earlier today)', () => {
    expect(countdownTone(0, true)).toBe('danger')
    expect(countdownTone(-1, false)).toBe('warning')
  })
})

describe('tasks', () => {
  const now = new Date(2026, 11, 9, 9)
  it('open = not started or in progress', () => {
    expect(isOpenTask('not_started')).toBe(true)
    expect(isOpenTask('in_progress')).toBe(true)
    expect(isOpenTask('submitted')).toBe(false)
    expect(isOpenTask('graded')).toBe(false)
  })
  it('overdue = open and past due', () => {
    expect(isOverdue({ status: 'in_progress', dueDate: new Date(2026, 11, 9, 8).toISOString() }, now)).toBe(true)
    expect(isOverdue({ status: 'submitted', dueDate: new Date(2026, 11, 9, 8).toISOString() }, now)).toBe(false)
    expect(isOverdue({ status: 'not_started', dueDate: new Date(2026, 11, 9, 10).toISOString() }, now)).toBe(false)
  })
})

describe('text helpers', () => {
  it('spells counts up to ten', () => {
    expect(spellCount(0)).toBe('No')
    expect(spellCount(2)).toBe('Two')
    expect(spellCount(10)).toBe('Ten')
    expect(spellCount(12)).toBe('12')
  })
  it('pluralizes', () => {
    expect(pluralize(1, 'session')).toBe('1 session')
    expect(pluralize(3, 'session')).toBe('3 sessions')
    expect(pluralize(2, 'class', 'classes')).toBe('2 classes')
    expect(linkedSessionsText(1)).toBe('1 study session will stay in your planner without the link.')
  })
  it('formats hours and percentages', () => {
    expect(formatHours(4)).toBe('4')
    expect(formatHours(4.5)).toBe('4.5')
    expect(formatHours(1.25)).toBe('1.3')
    expect(toPercent(1, 3)).toBe(33)
    expect(toPercent(5, 4)).toBe(100)
    expect(toPercent(1, 0)).toBe(0)
    expect(clampPercent(-5)).toBe(0)
    expect(clampPercent(120)).toBe(100)
  })
})
