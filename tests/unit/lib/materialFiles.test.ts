/** Study material files: the first-bytes check (D-071 keeps it before every upload) and the errors meant for the student. */
import { describe, expect, it } from 'vitest'
import { FileRefusedError, hasExpectedSignature, readUploadFile } from '@/lib/materialFiles'

const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
const ZIP = [0x50, 0x4b, 0x03, 0x04]
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]
const bytes = (values: number[]) => new Uint8Array(values)

describe('hasExpectedSignature', () => {
  it('old .doc and .ppt files are OLE (D0 CF 11 E0)', () => {
    expect(hasExpectedSignature(bytes(OLE), 'Notes.doc')).toBe(true)
    expect(hasExpectedSignature(bytes(OLE), 'Slides.PPT')).toBe(true)
    expect(hasExpectedSignature(bytes(ZIP), 'Notes.doc')).toBe(false)
    expect(hasExpectedSignature(bytes([0xd0, 0xcf, 0x11, 0x00]), 'Slides.ppt')).toBe(false)
  })

  it('.docx and .pptx are ZIP; a PDF starts with %PDF', () => {
    expect(hasExpectedSignature(bytes(ZIP), 'Notes.docx')).toBe(true)
    expect(hasExpectedSignature(bytes(ZIP), 'Slides.pptx')).toBe(true)
    expect(hasExpectedSignature(bytes(OLE), 'Slides.pptx')).toBe(false)
    expect(hasExpectedSignature(bytes(PDF), 'Lecture.pdf')).toBe(true)
    expect(hasExpectedSignature(bytes(ZIP), 'Lecture.pdf')).toBe(false)
  })
})

describe('readUploadFile', () => {
  const file = (values: number[], name: string) => new File([bytes(values), new Uint8Array(2000)], name)

  it('accepts a real old Word file and says what is saved about it', async () => {
    await expect(readUploadFile(file(OLE, 'Week 3.doc'))).resolves.toEqual({ fileName: 'Week 3.doc', fileType: 'docx', fileSizeKb: 2 })
  })

  it('refuses a renamed file with a message for the student', async () => {
    const refused = readUploadFile(file(PDF, 'Slides.ppt'))
    await expect(refused).rejects.toBeInstanceOf(FileRefusedError)
    await expect(refused).rejects.toThrow('“Slides.ppt” doesn’t look like a real PowerPoint file. It may be damaged or renamed.')
    await expect(readUploadFile(new File(['x'], 'notes.txt'))).rejects.toBeInstanceOf(FileRefusedError)
  })
})
