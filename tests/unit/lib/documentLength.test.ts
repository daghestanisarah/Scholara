import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { countPdfPages, countPptxSlides, readDocxPages, unitsFromFileSize } from '@/lib/documentLength'

/** Small hand-made files (generated once; see tests/README.md → Fixtures). */
const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)))

describe('countPdfPages', () => {
  it('reads /Count from the page tree', async () => expect(await countPdfPages(fixture('plain-3.pdf'))).toBe(3))
  it('reads the page tree inside a compressed object stream', async () =>
    expect(await countPdfPages(fixture('objstm-5.pdf'))).toBe(5))
  it('an incremental update: the largest count (the latest page tree)', async () =>
    expect(await countPdfPages(fixture('incremental-3.pdf'))).toBe(3))
  it('no /Count: counts the page objects', async () => expect(await countPdfPages(fixture('no-count-4.pdf'))).toBe(4))
  it('damaged or not a PDF: null (the caller estimates from the size)', async () => {
    expect(await countPdfPages(fixture('damaged.pdf'))).toBeNull()
    expect(await countPdfPages(fixture('slides-7.pptx'))).toBeNull()
  })
  it('the e2e upload file has 12 pages', async () => {
    const bytes = new Uint8Array(readFileSync(new URL('../../e2e/files/lecture-12.pdf', import.meta.url)))
    expect(await countPdfPages(bytes)).toBe(12)
  })
})

describe('countPptxSlides', () => {
  it('counts ppt/slides/slideN.xml in the ZIP file list (not rels or layouts)', () =>
    expect(countPptxSlides(fixture('slides-7.pptx'))).toBe(7))
  it('a Word file or a PDF: null', () => {
    expect(countPptxSlides(fixture('report-4.docx'))).toBeNull()
    expect(countPptxSlides(fixture('plain-3.pdf'))).toBeNull()
  })
})

describe('readDocxPages', () => {
  it('reads <Pages> from docProps/app.xml (deflated)', async () => expect(await readDocxPages(fixture('report-4.docx'))).toBe(4))
  it('stale: more words than the pages could hold → null', async () =>
    expect(await readDocxPages(fixture('stale-pages.docx'))).toBeNull())
  it('no app.xml, or not a ZIP: null', async () => {
    expect(await readDocxPages(fixture('no-app.docx'))).toBeNull()
    expect(await readDocxPages(fixture('plain-3.pdf'))).toBeNull()
  })
})

it('file-size fallback: about 100 KB per PDF page, 60 KB per slide, 25 KB per Word page; at least 1', () => {
  expect(unitsFromFileSize(2400, 'pdf')).toBe(24)
  expect(unitsFromFileSize(3150, 'pptx')).toBe(53)
  expect(unitsFromFileSize(310, 'docx')).toBe(12)
  expect(unitsFromFileSize(10, 'pdf')).toBe(1)
})
