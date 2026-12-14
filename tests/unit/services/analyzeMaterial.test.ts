import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { analyzeMaterial } from '@/services/aiService'
import type { CourseMaterial, FileMaterial } from '@/types'

/** The demo estimate (D-042): real lengths where the browser can read them. Waits ~0.9 s per call. */
const fixture = (name: string, type = 'application/octet-stream') =>
  new File([readFileSync(new URL(`../fixtures/${name}`, import.meta.url))], name, { type })

const upload = (fileName: string, fileType: FileMaterial['fileType'], fileSizeKb = 1): FileMaterial => ({
  id: 'm1', kind: 'file', courseId: 'course-cs301', title: 'Week 5: Trees', type: 'slides', fileName, fileType, fileSizeKb,
  uploadedAt: '2026-12-09T07:00:00.000Z', source: 'upload',
})

describe('analyzeMaterial (demo)', () => {
  it('a PDF: pages counted from the file', async () => {
    const analysis = await analyzeMaterial(upload('plain-3.pdf', 'pdf'), fixture('plain-3.pdf'), { courseCode: 'CS301' })
    expect(analysis).toMatchObject({ pages: 3, confidence: 'medium', demo: true })
    expect(analysis.reasons[0]).toBe('3 pages')
  })
  it('a .pptx: slides counted; a .docx: Word\'s saved pages', async () => {
    expect((await analyzeMaterial(upload('slides-7.pptx', 'pptx'), fixture('slides-7.pptx'))).slides).toBe(7)
    const word = await analyzeMaterial(upload('report-4.docx', 'docx'), fixture('report-4.docx'))
    expect(word.pages).toBe(4)
    expect(word.reasons[0]).toBe('4 pages (as saved by Word)')
  })
  it('unreadable length: guessed from the file size, confidence low', async () => {
    const analysis = await analyzeMaterial(upload('damaged.pdf', 'pdf', 800), fixture('damaged.pdf'))
    expect(analysis).toMatchObject({ pages: 8, confidence: 'low' })
    expect(analysis.reasons[0]).toBe('About 8 pages, estimated from the file size')
  })
  it('re-estimating without the file keeps the length and structure found before (Moodle)', async () => {
    const heaps = mockCourseMaterials.find((item) => item.id === 'mat-cs301-w10-slides')!
    const again = await analyzeMaterial(heaps, null, { courseCode: 'CS301' })
    expect(again).toMatchObject({ slides: 42, sections: 4, estimatedMinutes: heaps.analysis!.estimatedMinutes })
    expect(again.topics).toEqual(heaps.analysis!.topics)
  })
  it('a note: pages from its words; a link: one sitting, confidence low', async () => {
    const body = Array.from({ length: 500 }, () => 'word').join(' ')
    const note: CourseMaterial = { ...upload('x', 'pdf'), kind: 'note', type: 'notes', body } as unknown as CourseMaterial
    expect(await analyzeMaterial(note, null)).toMatchObject({ pages: 2, confidence: 'medium' })
    const link = { ...upload('x', 'pdf'), kind: 'link', url: 'https://example.edu' } as unknown as CourseMaterial
    expect(await analyzeMaterial(link, null)).toMatchObject({ confidence: 'low', estimatedMinutes: 30 })
  })
  it('cancelling rejects with an AbortError', async () => {
    const controller = new AbortController()
    const run = analyzeMaterial(upload('plain-3.pdf', 'pdf'), null, { signal: controller.signal })
    controller.abort()
    await expect(run).rejects.toMatchObject({ name: 'AbortError' })
  })
})
