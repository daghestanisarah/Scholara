/**
 * Files in Supabase Storage (backend step 3d, D-071), through the app's services as the browser
 * calls them: materials, the imported calendar file and the profile photo. Private buckets, one
 * folder per student, the bucket limits, the quota in the database, signed links of about a minute.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { FileRefusedError } from '@/lib/materialFiles'
import type { NewAcademicEvent } from '@/services/academicCalendarService'
import { supabaseAcademicCalendarService as calendar } from '@/services/supabase/academicCalendarService'
import { supabase } from '@/services/supabase/client'
import { supabaseCourseMaterialService as materials } from '@/services/supabase/courseMaterialService'
import { supabaseCourseService as courses } from '@/services/supabase/courseService'
import { supabaseStudentService as students } from '@/services/supabase/studentService'
import { adminClient, anonClient, browserEnv, createStudent, deleteStudents, psql, psqlJson, type TestStudent } from './support/stack'

let owner: TestStudent
let other: TestStudent

/** Every stored file of the student, "bucket/path", sorted. */
const filesOf = (student: TestStudent) =>
  psqlJson<string[] | null>(
    `select json_agg(bucket_id || '/' || name order by bucket_id, name) from storage.objects where (storage.foldername(name))[1] = '${student.id}'`,
  ) ?? []

/** Removes a student's files (deleting the account doesn't; step 6 will). */
async function removeAllFiles(student: TestStudent | undefined) {
  if (!student) return
  for (const entry of filesOf(student)) {
    const [bucket, ...path] = entry.split('/')
    await adminClient().storage.from(bucket).remove([path.join('/')])
  }
}

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, ...new Array(3000).fill(0x20)])
const pdf = (name = 'Lecture 1.pdf') => new File([PDF], name, { type: 'application/pdf' })
const ICS = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n'
/** A 1×1 WebP, as the photo cropper makes it. */
const PHOTO = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA='
const start: NewAcademicEvent = { title: 'Semester starts', category: 'semester_start', start: '2027-02-01', precision: 'day', source: 'calendar_upload', confidence: 'high', originalText: '1 Feb' }

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  ;[owner, other] = await Promise.all([createStudent('Files'), createStudent('Other')])
  await supabase().auth.signOut({ scope: 'local' })
  const { error } = await supabase().auth.signInWithPassword({ email: owner.email, password: owner.password })
  if (error) throw error
}, 120_000)

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await removeAllFiles(owner)
  await removeAllFiles(other)
  await deleteStudents(owner, other)
  vi.unstubAllEnvs()
})

describe('the buckets', () => {
  it('three private buckets with their size limits and content types', () => {
    expect(psqlJson(`select json_agg(json_build_object('id', id, 'public', public, 'limit', file_size_limit) order by id) from storage.buckets where id in ('materials', 'calendars', 'avatars')`)).toEqual([
      { id: 'avatars', public: false, limit: 512 * 1024 },
      { id: 'calendars', public: false, limit: 10 * 1024 * 1024 },
      { id: 'materials', public: false, limit: 25 * 1024 * 1024 },
    ])
    expect(psqlJson(`select to_json(allowed_mime_types) from storage.buckets where id = 'materials'`)).toContain('application/msword')
    expect(psqlJson(`select to_json(allowed_mime_types) from storage.buckets where id = 'calendars'`)).toContain('text/calendar')
  })

  it('the quota lives in one function: 500 MB', () => {
    expect(psqlJson('select private.storage_quota_bytes()')).toBe(500 * 1024 * 1024)
  })
})

describe('materials', () => {
  let courseId: string
  beforeAll(async () => {
    ;({ id: courseId } = await courses.createCourse({ code: 'CS210', title: 'Files', instructor: '', credits: 3, color: 'sky', description: '', meetings: [] }))
  })

  it('an upload stores the file in the student’s folder under the material’s id; signed links open and download it', async () => {
    const material = await materials.uploadMaterialFile({ courseId, title: 'Lecture 1', type: 'slides', file: pdf() })
    expect(psqlJson(`select to_json(file_path) from public.materials where id = '${material.id}'`)).toBe(`${owner.id}/${material.id}.pdf`)
    expect(psqlJson(`select (metadata ->> 'size')::int from storage.objects where name = '${owner.id}/${material.id}.pdf'`)).toBe(PDF.length)

    const links = (await materials.getMaterialFileLinks(material.id))!
    expect(links.expiresAt! - Date.now()).toBeGreaterThan(50_000)
    expect(links.expiresAt! - Date.now()).toBeLessThanOrEqual(60_000)
    const opened = await fetch(links.open)
    expect(opened.status).toBe(200)
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(PDF)
    const downloaded = await fetch(links.download)
    expect(downloaded.headers.get('content-disposition')).toContain('filename="Lecture 1.pdf"')

    // The study estimate reads the file itself
    const file = (await materials.getMaterialFile(material.id))!
    expect([file.name, file.size, file.type]).toEqual(['Lecture 1.pdf', PDF.length, 'application/pdf'])

    await materials.deleteMaterial(material.id)
    expect(filesOf(owner).filter((entry) => entry.startsWith('materials/'))).toEqual([])
  })

  it('a material from before step 3d (no stored file) has no links', async () => {
    const id = psql(
      `insert into public.materials (user_id, course_id, kind, title, type, file_name, file_type, file_size_kb) values ('${owner.id}', '${courseId}', 'file', 'Old', 'reading', 'old.pdf', 'pdf', 3) returning id`,
    )
    expect(await materials.getMaterialFileLinks(id)).toBeNull()
    expect(await materials.getMaterialFile(id)).toBeNull()
    await materials.deleteMaterial(id)
  })

  it('a renamed file never reaches Storage', async () => {
    await expect(materials.uploadMaterialFile({ courseId, title: 'Fake', type: 'reading', file: new File(['hello'], 'fake.doc') })).rejects.toBeInstanceOf(FileRefusedError)
    expect(filesOf(owner).filter((entry) => entry.startsWith('materials/'))).toEqual([])
  })

  it('deleting a course removes its materials’ files', async () => {
    const { id } = await courses.createCourse({ code: 'CS211', title: 'Gone', instructor: '', credits: 3, color: 'sky', description: '', meetings: [] })
    await materials.uploadMaterialFile({ courseId: id, title: 'A', type: 'reading', file: pdf('a.pdf') })
    await materials.uploadMaterialFile({ courseId: id, title: 'B', type: 'reading', file: pdf('b.pdf') })
    expect(filesOf(owner).filter((entry) => entry.startsWith('materials/'))).toHaveLength(2)
    await courses.deleteCourse(id)
    expect(filesOf(owner).filter((entry) => entry.startsWith('materials/'))).toEqual([])
  })
})

describe('only the student reaches their files', () => {
  it('another student can’t read, replace, list or delete them, nor write into their folder; signed out, nothing', async () => {
    const path = `${owner.id}/private.pdf`
    expect((await supabase().storage.from('materials').upload(path, PDF, { contentType: 'application/pdf' })).error).toBeNull()

    const theirs = other.db.storage.from('materials')
    expect((await theirs.download(path)).error).not.toBeNull()
    expect((await theirs.createSignedUrl(path, 60)).error).not.toBeNull()
    expect((await theirs.list(owner.id)).data).toEqual([])
    expect((await theirs.upload(`${owner.id}/planted.pdf`, PDF, { contentType: 'application/pdf' })).error).not.toBeNull()
    expect((await theirs.upload(path, PDF, { contentType: 'application/pdf', upsert: true })).error).not.toBeNull()
    await theirs.remove([path])
    expect(filesOf(owner)).toContain(`materials/${path}`)

    const anon = anonClient().storage.from('materials')
    expect((await anon.download(path)).error).not.toBeNull()
    expect((await anon.upload(`${owner.id}/anon.pdf`, PDF, { contentType: 'application/pdf' })).error).not.toBeNull()

    // A row can't point to another student's file
    const { error } = await other.db.from('academic_calendars').upsert({ semester: '', file_path: path })
    expect(error?.code).toBe('23514')
    await supabase().storage.from('materials').remove([path])
  })

  it('the buckets refuse a file over their size or of another type', async () => {
    const big = await supabase().storage.from('avatars').upload(`${owner.id}/big.png`, new Uint8Array(600 * 1024), { contentType: 'image/png' })
    expect(big.error?.message).toMatch(/maximum allowed size/)
    const text = await supabase().storage.from('materials').upload(`${owner.id}/a.txt`, 'hello', { contentType: 'text/plain' })
    expect(text.error?.message).toMatch(/mime type/i)
  })
})

describe('the quota', () => {
  /** Sets the quota for this test only (it lives in one function), then puts 500 MB back. */
  const withQuota = async (bytes: number, run: () => Promise<void>) => {
    psql(`create or replace function private.storage_quota_bytes() returns bigint language sql immutable set search_path = '' as $$ select ${bytes}::bigint $$`)
    try {
      await run()
    } finally {
      psql(`create or replace function private.storage_quota_bytes() returns bigint language sql immutable set search_path = '' as $$ select 500::bigint * 1024 * 1024 $$`)
    }
  }

  it('a file that would go over it is refused with how much is used; replacing a file counts only the new one', async () => {
    const { id: courseId } = await courses.createCourse({ code: 'CS212', title: 'Quota', instructor: '', credits: 3, color: 'sky', description: '', meetings: [] })
    await withQuota(PDF.length * 2 + 100, async () => {
      await materials.uploadMaterialFile({ courseId, title: 'One', type: 'reading', file: pdf('one.pdf') })
      await materials.uploadMaterialFile({ courseId, title: 'Two', type: 'reading', file: pdf('two.pdf') })
      const refused = materials.uploadMaterialFile({ courseId, title: 'Three', type: 'reading', file: pdf('three.pdf') })
      await expect(refused).rejects.toBeInstanceOf(FileRefusedError)
      await expect(refused).rejects.toThrow(/^Your storage is full\. You’re using 6 KB of 6 KB\. Delete some files to make room, then try again\.$/)
      expect((await materials.getCourseMaterials()).map((item) => item.title)).not.toContain('Three') // no material without its file
      expect(psqlJson(`select count(*) from storage.objects where (storage.foldername(name))[1] = '${owner.id}'`)).toBe(2)

      // Replacing a file of the same size fits: the old one doesn't count twice
      const [first] = filesOf(owner)
      const replaced = await supabase().storage.from('materials').upload(first.replace('materials/', ''), PDF, { contentType: 'application/pdf', upsert: true })
      expect(replaced.error).toBeNull()
      // Another student has their own quota
      expect((await other.db.storage.from('materials').upload(`${other.id}/mine.pdf`, PDF, { contentType: 'application/pdf' })).error).toBeNull()
    })
    expect((await supabase().rpc('storage_usage')).data).toEqual([{ used_bytes: PDF.length * 2, quota_bytes: 500 * 1024 * 1024 }])
    await courses.deleteCourse(courseId)
    expect((await anonClient().rpc('storage_usage')).error).not.toBeNull()
  })
})

describe('the imported calendar file', () => {
  const stored = () => filesOf(owner).filter((entry) => entry.startsWith('calendars/'))

  it('is stored with its calendar, replaced by the next import, kept by typed-in dates and removed with the calendar', async () => {
    const first = await calendar.saveAcademicCalendar({ events: [start], fileName: 'fall.ics', file: new File([ICS], 'fall.ics') })
    expect(first.hasFile).toBe(true)
    expect(stored()).toHaveLength(1)
    const link = (await calendar.getCalendarFileLink())!
    const response = await fetch(link)
    expect(await response.text()).toBe(ICS)
    expect(response.headers.get('content-disposition')).toMatch(/filename="?fall\.ics"?/)

    const [firstFile] = stored()
    await calendar.saveAcademicCalendar({ events: [start], fileName: 'spring.ics', file: new File([ICS], 'spring.ics') })
    const [second] = stored()
    expect(stored()).toHaveLength(1) // the old file is gone
    expect(second).not.toBe(firstFile)

    expect((await calendar.saveAcademicCalendar({ events: [start], keepUpload: true })).hasFile).toBe(true)
    expect(stored()).toEqual([second])

    // Pasted text: no file any more
    expect((await calendar.saveAcademicCalendar({ events: [start] })).hasFile).toBeUndefined()
    expect(stored()).toEqual([])
    expect(await calendar.getCalendarFileLink()).toBeNull()

    await calendar.saveAcademicCalendar({ events: [start], fileName: 'fall.ics', file: new File([ICS], 'fall.ics') })
    await calendar.clearAcademicCalendar()
    expect(stored()).toEqual([])
  })

  it('a calendar that can’t be saved leaves no file behind', async () => {
    await expect(calendar.saveAcademicCalendar({ events: [{ ...start, title: ' ' }], fileName: 'bad.ics', file: new File([ICS], 'bad.ics') })).rejects.toBeDefined()
    expect(stored()).toEqual([])
  })
})

describe('the profile photo', () => {
  it('is stored in the avatars bucket and shown from there; a new photo replaces the old file; Remove deletes it', async () => {
    const withPhoto = await students.updateStudentAvatar(PHOTO)
    expect(withPhoto.avatarUrl).toMatch(/^blob:/)
    const [first] = filesOf(owner).filter((entry) => entry.startsWith('avatars/'))
    expect(first).toMatch(new RegExp(`^avatars/${owner.id}/avatar-[0-9a-f-]+\\.webp$`))
    expect(psqlJson(`select json_build_object('path', avatar_path, 'url', avatar_url) from public.profiles where user_id = '${owner.id}'`)).toEqual({
      path: first.replace('avatars/', ''),
      url: null,
    })

    await students.updateStudentAvatar(PHOTO)
    const now = filesOf(owner).filter((entry) => entry.startsWith('avatars/'))
    expect(now).toHaveLength(1)
    expect(now[0]).not.toBe(first)

    const removed = await students.removeStudentAvatar()
    expect(removed.avatarUrl).toBeUndefined()
    expect(filesOf(owner).filter((entry) => entry.startsWith('avatars/'))).toEqual([])
  })

  it('a photo from before step 3d (a data URL) still shows', async () => {
    psql(`update public.profiles set avatar_url = '${PHOTO}', avatar_path = null where user_id = '${owner.id}'`)
    expect((await students.getCurrentStudent()).avatarUrl).toBe(PHOTO)
    psql(`update public.profiles set avatar_url = null where user_id = '${owner.id}'`)
  })
})
