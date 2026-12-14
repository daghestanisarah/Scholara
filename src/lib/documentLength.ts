/**
 * Reads how long an uploaded document is, in the browser and without any library (D-042):
 * - PDF: the page tree's `/Type /Pages … /Count N` (the largest, so incremental updates count),
 *   also inside compressed object streams (inflated with the built-in `DecompressionStream`);
 *   else the number of `/Type /Page` objects; else null.
 * - PowerPoint (.pptx): the `ppt/slides/slideN.xml` entries in the ZIP's file list (exact).
 * - Word (.docx): `<Pages>` in `docProps/app.xml`, as Word saved it; null when it is missing or
 *   stale (fewer pages than `<Words>` could fit).
 * Each returns null when it can't tell; the caller then estimates from the file size.
 */

const latin1 = new TextDecoder('latin1')

async function inflate(bytes: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array | null> {
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream(format))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

// ── PDF ───────────────────────────────────────────────────────────────

/** The largest `/Count` of a `/Type /Pages` dictionary in this text (null if none). */
function pagesCount(text: string): number | null {
  let best: number | null = null
  const pagesType = /\/Type\s*\/Pages\b/g
  for (let match = pagesType.exec(text); match; match = pagesType.exec(text)) {
    // The dictionary around it: from the "<<" before it to the next "/Type" or "endobj"
    const start = text.lastIndexOf('<<', match.index)
    const rest = text.slice(match.index + match[0].length, match.index + 2000)
    const end = rest.search(/\/Type\b|endobj/)
    const dict = text.slice(Math.max(0, start), match.index) + (end === -1 ? rest : rest.slice(0, end))
    const count = /\/Count\s+(\d+)/.exec(dict)
    if (count) best = Math.max(best ?? 0, Number(count[1]))
  }
  return best
}

/** Number of `/Type /Page` objects (not `/Pages`). */
function pageObjects(text: string): number {
  return (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) ?? []).length
}

/** The contents of compressed object streams (`/Type /ObjStm`, FlateDecode), as text. */
async function objectStreams(bytes: Uint8Array, text: string): Promise<string[]> {
  const found: string[] = []
  const header = /\/Type\s*\/ObjStm\b/g
  for (let match = header.exec(text); match; match = header.exec(text)) {
    const dictStart = text.lastIndexOf('<<', match.index)
    const streamWord = text.indexOf('stream', match.index)
    if (dictStart === -1 || streamWord === -1) continue
    const dict = text.slice(dictStart, streamWord)
    if (!/\/FlateDecode/.test(dict)) continue
    let dataStart = streamWord + 'stream'.length
    if (text[dataStart] === '\r') dataStart += 1
    if (text[dataStart] === '\n') dataStart += 1
    const length = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict)
    const dataEnd = length ? dataStart + Number(length[1]) : text.indexOf('endstream', dataStart)
    if (dataEnd <= dataStart) continue
    const inflated = await inflate(bytes.subarray(dataStart, dataEnd), 'deflate')
    if (inflated) found.push(latin1.decode(inflated))
  }
  return found
}

/** Pages of a PDF, or null when they can't be found. */
export async function countPdfPages(bytes: Uint8Array): Promise<number | null> {
  const text = latin1.decode(bytes)
  if (!text.startsWith('%PDF')) return null
  const plain = pagesCount(text)
  if (plain) return plain
  const streams = await objectStreams(bytes, text)
  const counts = streams.map(pagesCount).filter((count): count is number => count !== null)
  if (counts.length > 0) return Math.max(...counts)
  const objects = pageObjects(text) + streams.reduce((sum, stream) => sum + pageObjects(stream), 0)
  return objects > 0 ? objects : null
}

// ── ZIP (PowerPoint and Word) ─────────────────────────────────────────

interface ZipEntry {
  name: string
  method: number
  compressedSize: number
  localHeaderOffset: number
}

/** The ZIP's file list (central directory), or null if this isn't a readable ZIP. */
function zipEntries(bytes: Uint8Array): ZipEntry[] | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // End of central directory: the last "PK\x05\x06", within the last 64 KB + 22 bytes
  let eocd = -1
  for (let index = bytes.length - 22; index >= Math.max(0, bytes.length - 65557); index -= 1) {
    if (view.getUint32(index, true) === 0x06054b50) {
      eocd = index
      break
    }
  }
  if (eocd === -1) return null
  const total = view.getUint16(eocd + 10, true)
  let offset = view.getUint32(eocd + 16, true)
  const entries: ZipEntry[] = []
  for (let index = 0; index < total; index += 1) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) return null
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    entries.push({
      method: view.getUint16(offset + 10, true),
      compressedSize: view.getUint32(offset + 20, true),
      localHeaderOffset: view.getUint32(offset + 42, true),
      name: latin1.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)),
    })
    offset += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

async function zipFileText(bytes: Uint8Array, entry: ZipEntry): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const local = entry.localHeaderOffset
  if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) return null
  const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
  const data = bytes.subarray(dataStart, dataStart + entry.compressedSize)
  if (entry.method === 0) return new TextDecoder().decode(data)
  if (entry.method !== 8) return null
  const inflated = await inflate(data, 'deflate-raw')
  return inflated ? new TextDecoder().decode(inflated) : null
}

/** Slides of a .pptx, or null when it isn't a readable PowerPoint file. */
export function countPptxSlides(bytes: Uint8Array): number | null {
  const entries = zipEntries(bytes)
  if (!entries) return null
  const slides = entries.filter((entry) => /^ppt\/slides\/slide\d+\.xml$/.test(entry.name)).length
  return slides > 0 ? slides : null
}

/** Most words a page could plausibly hold; more means Word's saved page count is stale. */
const MAX_WORDS_PER_PAGE = 1000

/** Pages of a .docx as Word saved them, or null when missing or stale. */
export async function readDocxPages(bytes: Uint8Array): Promise<number | null> {
  const entry = zipEntries(bytes)?.find((item) => item.name === 'docProps/app.xml')
  if (!entry) return null
  const xml = await zipFileText(bytes, entry)
  const pages = Number(/<Pages>(\d+)<\/Pages>/.exec(xml ?? '')?.[1] ?? 0)
  if (pages < 1) return null
  const words = Number(/<Words>(\d+)<\/Words>/.exec(xml ?? '')?.[1] ?? 0)
  return words > pages * MAX_WORDS_PER_PAGE ? null : pages
}

// ── Fallback ──────────────────────────────────────────────────────────

/** Rough size of one page or slide, for files whose length can't be read. */
export const KB_PER_UNIT = { pdf: 100, pptx: 60, docx: 25 } as const

/** Pages or slides guessed from the file size (at least 1). */
export function unitsFromFileSize(fileSizeKb: number, fileType: keyof typeof KB_PER_UNIT): number {
  return Math.max(1, Math.round(fileSizeKb / KB_PER_UNIT[fileType]))
}
