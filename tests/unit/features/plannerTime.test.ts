import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HOUR_RANGE, blockPosition, findConflicts, formatWeekRange, layoutLanes, overlapLabel, overlapWhat,
  overlappingIds, snapMinutes,
} from '@/features/planner/plannerTime'
import { at, session } from '../factories'

const a = session({ id: 'a', start: at(2026, 12, 9, 10), end: at(2026, 12, 9, 11) })
const b = session({ id: 'b', start: at(2026, 12, 9, 10, 30), end: at(2026, 12, 9, 12) })
const c = session({ id: 'c', start: at(2026, 12, 9, 11), end: at(2026, 12, 9, 11, 30) })
const d = session({ id: 'd', start: at(2026, 12, 9, 14), end: at(2026, 12, 9, 15) })

describe('overlaps', () => {
  it('finds the sessions a span overlaps, in time order, not itself', () => {
    expect(findConflicts({ start: at(2026, 12, 9, 10, 45), end: at(2026, 12, 9, 11, 15) }, [c, b, a, d]).map((s) => s.id)).toEqual(['a', 'b', 'c'])
    expect(findConflicts({ id: 'a', start: a.start, end: a.end }, [a, b]).map((s) => s.id)).toEqual(['b'])
    expect(findConflicts({ start: at(2026, 12, 9, 11), end: at(2026, 12, 9, 14) }, [a, d])).toEqual([])
  })
  it('lists every session that overlaps another', () => {
    expect([...overlappingIds([d, c, b, a])].sort()).toEqual(['a', 'b', 'c'])
    expect(overlappingIds([a, d]).size).toBe(0)
  })
  it('places overlapping sessions side by side in as few lanes as possible', () => {
    const lanes = layoutLanes([a, b, c, d])
    expect(lanes.get('a')).toEqual({ index: 0, count: 2 })
    expect(lanes.get('b')).toEqual({ index: 1, count: 2 })
    expect(lanes.get('c')).toEqual({ index: 0, count: 2 })
    expect(lanes.get('d')).toEqual({ index: 0, count: 1 })
  })
  it('words the warning (D-039)', () => {
    expect(overlapLabel(true, true)).toBe('Overlaps another session and a class')
    expect(overlapLabel(true, false)).toBe('Overlaps another session')
    expect(overlapLabel(false, true)).toBe('Overlaps a class')
    expect(overlapLabel(false, false)).toBeNull()
    expect(overlapWhat(1, 0)).toBe('another session')
    expect(overlapWhat(2, 0)).toBe('2 sessions')
    expect(overlapWhat(0, 1)).toBe('a class')
    expect(overlapWhat(1, 2)).toBe('another session and 2 classes')
  })
})

describe('grid helpers', () => {
  it('snaps to the step', () => {
    expect(snapMinutes(607)).toBe(600)
    expect(snapMinutes(608)).toBe(615)
  })
  it('positions a block inside the visible hours, or hides it', () => {
    expect(DEFAULT_HOUR_RANGE).toEqual({ startHour: 7, endHour: 22 })
    const first = blockPosition(7 * 60, 60, DEFAULT_HOUR_RANGE)
    const second = blockPosition(8 * 60, 120, DEFAULT_HOUR_RANGE)
    expect(first?.top).toBe(0)
    expect(second!.top).toBe(first!.height)
    expect(second!.height).toBe(2 * first!.height)
    expect(blockPosition(5 * 60, 60, DEFAULT_HOUR_RANGE)).toBeNull()
    expect(blockPosition(22 * 60, 30, DEFAULT_HOUR_RANGE)).toBeNull()
    expect(blockPosition(6 * 60, 120, DEFAULT_HOUR_RANGE)).toMatchObject({ top: 0, height: first!.height, clippedTop: true, clippedBottom: false })
  })
  it('formats the week range, with the year once (or twice across years)', () => {
    expect(formatWeekRange(new Date(2026, 11, 7))).toBe('7\u2009–\u200913 Dec 2026') // Intl's range: one month, thin spaces (en-GB)
    expect(formatWeekRange(new Date(2026, 11, 28))).toBe('28 Dec 2026\u2009–\u20093 Jan 2027')
  })
})
