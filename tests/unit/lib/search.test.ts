import { describe, expect, it } from 'vitest'
import {
  highlightRanges, isShortQuery, matchRank, matchesQuery, normalizeText, rankMatches, searchText, searchWords, type Searchable,
} from '@/lib/search'

describe('matching', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(normalizeText('Résumé ÉCOLE')).toBe('resume ecole')
    expect(searchWords('  Database   MIDTERM ')).toEqual(['database', 'midterm'])
    expect(matchesQuery('Database Systems midterm', 'database  MIDTERM')).toBe(true)
    expect(matchesQuery('Café notes', 'cafe')).toBe(true)
  })
  it('needs every word, in any order and anywhere', () => {
    expect(matchesQuery('Graph algorithms lab', 'lab graph')).toBe(true)
    expect(matchesQuery('Graph algorithms lab', 'graph quiz')).toBe(false)
    expect(matchesQuery('anything', '   ')).toBe(true)
  })
  it('joins searchable fields, skipping empty ones', () => {
    expect(searchText(['CS301', undefined, '', null, 'Algorithms'])).toBe('CS301 Algorithms')
  })
  it('treats one character as a short query', () => {
    expect(isShortQuery(' c ')).toBe(true)
    expect(isShortQuery('cs')).toBe(false)
  })
})

describe('ranking', () => {
  const course: Searchable = { title: 'Algorithms', text: 'CS301 Algorithms Dr. Example', code: 'CS301', matchesShortQuery: true }
  const startsWith: Searchable = { title: 'Algorithms quiz', text: 'Algorithms quiz CS301' }
  const contains: Searchable = { title: 'Graph algorithms lab', text: 'Graph algorithms lab CS301' }
  const elsewhere: Searchable = { title: 'Lab report', text: 'Lab report about algorithms' }

  it('ranks code, then title start, then title contains, then elsewhere', () => {
    expect(matchRank(course, 'cs 301')).toBe(0)
    expect(matchRank(startsWith, 'algorithms')).toBe(1)
    expect(matchRank(contains, 'algorithms')).toBe(2)
    expect(matchRank(elsewhere, 'algorithms')).toBe(3)
    expect(matchRank(elsewhere, 'quiz')).toBeNull()
  })
  it('keeps the input order within a rank', () => {
    const second: Searchable = { title: 'Algorithms homework', text: 'Algorithms homework' }
    expect(rankMatches([elsewhere, contains, startsWith, second, course], 'algorithms')).toEqual([startsWith, second, course, contains, elsewhere])
    expect(rankMatches([startsWith, course], 'cs301')).toEqual([course, startsWith])
  })
  it('matches a 1-character query only against course codes', () => {
    expect(matchRank(course, 'c')).toBe(1)
    expect(matchRank(course, 'x')).toBeNull()
    expect(matchRank(startsWith, 'a')).toBeNull()
    expect(matchRank({ ...course, code: 'C' }, 'c')).toBe(0)
  })
})

describe('highlightRanges', () => {
  it('marks each word’s first occurrence, merged and in order', () => {
    expect(highlightRanges('Graph algorithms lab', 'lab graph')).toEqual([[0, 5], [17, 20]])
    expect(highlightRanges('Database systems', 'data base')).toEqual([[0, 8]])
    expect(highlightRanges('Graph', 'quiz')).toEqual([])
  })
  it('maps offsets back to the original accented title', () => {
    expect(highlightRanges('Résumé tips', 'resume')).toEqual([[0, 6]])
    expect(highlightRanges('Résumé tips', 'tips')).toEqual([[9, 13]])
  })
})
