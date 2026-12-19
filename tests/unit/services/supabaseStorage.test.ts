/** The Storage helpers of supabase mode (D-071): paths, content types, messages, photo bytes. */
import { describe, expect, it } from 'vitest'
import { contentTypeFor, dataUrlToBlob, SIGNED_LINK_SECONDS, storagePath, uploadErrorMessage } from '@/services/supabase/storage'

describe('storage helpers', () => {
  it('a file lives in its owner’s folder, under a name of our own with its extension', () => {
    expect(storagePath('u-1', 'm-2', 'Lecture 3 (final).PDF')).toBe('u-1/m-2.pdf')
    expect(storagePath('u-1', 'calendar-x', 'fall.ics')).toBe('u-1/calendar-x.ics')
    expect(storagePath('u-1', 'f', 'README')).toBe('u-1/f')
  })

  it('every accepted extension has the content type its bucket allows', () => {
    expect(contentTypeFor('a.doc')).toBe('application/msword')
    expect(contentTypeFor('a.ppt')).toBe('application/vnd.ms-powerpoint')
    expect(contentTypeFor('a.ics')).toBe('text/calendar')
    expect(contentTypeFor('a.JPG')).toBe('image/jpeg')
    expect(contentTypeFor('a.exe')).toBe('application/octet-stream')
  })

  it('a refused upload says why', () => {
    expect(uploadErrorMessage({ message: 'database error, code: 53100' }, { used: 498 * 1024 * 1024, quota: 500 * 1024 * 1024 })).toBe(
      'Your storage is full. You’re using 498.0 MB of 500.0 MB. Delete some files to make room, then try again.',
    )
    expect(uploadErrorMessage({ message: 'database error, code: 53100' })).toBe('Your storage is full. Delete some files to make room, then try again.')
    expect(uploadErrorMessage({ message: 'The object exceeded the maximum allowed size', statusCode: '413' })).toBe('This file is too big to store. Choose a smaller file.')
    expect(uploadErrorMessage({ message: 'mime type text/plain is not supported' })).toBe('This type of file can’t be stored. Choose another file.')
    expect(uploadErrorMessage({ message: 'fetch failed' })).toBe('The file couldn’t be uploaded. Check your connection and try again.')
  })

  it('signed links work for about a minute', () => {
    expect(SIGNED_LINK_SECONDS).toBe(60)
  })

  it('a photo’s data URL becomes its bytes', async () => {
    const blob = dataUrlToBlob('data:image/webp;base64,UklGRg==')
    expect(blob.type).toBe('image/webp')
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([0x52, 0x49, 0x46, 0x46])
  })
})
