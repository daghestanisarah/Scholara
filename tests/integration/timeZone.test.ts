/**
 * The student's time zone in the database (D-068, migration 20261218100000_time_zone.sql): sign-up
 * takes the browser's zone (unknown → UTC), the profile only takes real zone names, teaching week 1
 * defaults to the sign-up week in that zone, and the app offers only zones both sides know.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { resetTimeZone } from '@/lib/timeZone'
import { supabase } from '@/services/supabase/client'
import { supabaseStudentService as studentService } from '@/services/supabase/studentService'
import { adminClient, anonClient, browserEnv, createStudent, deleteStudents, psql, type TestStudent } from './support/stack'

let berlin: TestStudent | undefined
let unknown: TestStudent | undefined
let missing: TestStudent | undefined

beforeAll(async () => {
  for (const [name, value] of Object.entries(browserEnv())) vi.stubEnv(name, value)
  ;[berlin, unknown, missing] = await Promise.all([
    createStudent('Berlin', 'Europe/Berlin'),
    createStudent('Unknown', 'Mars/Olympus'),
    createStudent('Missing', null),
  ])
}, 60_000)

afterAll(async () => {
  await supabase().auth.signOut({ scope: 'local' })
  await deleteStudents(berlin, unknown, missing)
  resetTimeZone()
  vi.unstubAllEnvs()
})

describe('sign-up', () => {
  it('takes the browser’s zone; an unknown or missing one becomes UTC', async () => {
    const zone = async (student?: TestStudent) => (await student!.db.from('profiles').select('time_zone').single()).data?.time_zone
    expect(await zone(berlin)).toBe('Europe/Berlin')
    expect(await zone(unknown)).toBe('UTC')
    expect(await zone(missing)).toBe('UTC')
  })

  it('teaching week 1 defaults to the Monday of the sign-up week in the student’s zone (no longer Amman)', () => {
    const expected = psql(`select (date_trunc('week', now() at time zone 'Europe/Berlin'))::date`)
    expect(psql(`select teaching_week_one from public.profiles where user_id = '${berlin!.id}'`)).toBe(expected)
    expect(psql(`select column_default from information_schema.columns where table_name = 'profiles' and column_name = 'teaching_week_one'`)).not.toMatch(/Amman/)
  })
})

describe('the profile only takes real zone names', () => {
  it('saves a real zone and refuses a made-up one (22023), for the student and in SQL', async () => {
    const db = berlin!.db
    expect((await db.from('profiles').update({ time_zone: 'Pacific/Auckland' }).eq('user_id', berlin!.id).select('time_zone').single()).data)
      .toEqual({ time_zone: 'Pacific/Auckland' })
    for (const bad of ['Mars/Olympus', '', 'EST5EDT,M3.2.0,M11.1.0', 'europe/berlin ']) {
      const { error } = await db.from('profiles').update({ time_zone: bad }).eq('user_id', berlin!.id).select('time_zone').single()
      expect(error?.code, bad).toBe('22023')
    }
    expect(() => psql(`update public.profiles set time_zone = 'Nowhere/Land' where user_id = '${berlin!.id}'`)).toThrow(/Unknown time zone/)
    expect((await db.from('profiles').select('time_zone').single()).data).toEqual({ time_zone: 'Pacific/Auckland' })
  })

  it('another student’s zone can’t be changed (row-level security)', async () => {
    const { data } = await berlin!.db.from('profiles').update({ time_zone: 'Asia/Tokyo' }).eq('user_id', unknown!.id).select('time_zone')
    expect(data).toEqual([])
    expect(psql(`select time_zone from public.profiles where user_id = '${unknown!.id}'`)).toBe('UTC')
  })
})

describe('the zones on offer', () => {
  it('the database lists its zones to signed-in students only', async () => {
    const { data } = await berlin!.db.rpc('time_zone_names')
    expect(data).toEqual(expect.arrayContaining(['Asia/Amman', 'Europe/Berlin', 'America/Los_Angeles', 'Pacific/Auckland', 'UTC']))
    const signedOut = await anonClient().rpc('time_zone_names')
    expect(signedOut.error).not.toBeNull()
  })

  it('the app offers only zones both the browser and the database accept, and every one saves', async () => {
    const { error } = await supabase().auth.signInWithPassword({ email: missing!.email, password: missing!.password })
    if (error) throw error
    const choices = await studentService.getTimeZoneChoices()
    const accepted = new Set((await adminClient().rpc('time_zone_names')).data as string[])
    expect(choices.length).toBeGreaterThan(300)
    expect(choices.every((zone) => accepted.has(zone))).toBe(true)
    expect(choices).toEqual(expect.arrayContaining(['Asia/Amman', 'Europe/Berlin', 'America/Los_Angeles', 'Pacific/Auckland']))
    // Every choice passes the database's check (one statement, so it stays quick)
    const list = choices.map((zone) => `'${zone}'`).join(',')
    expect(psql(`select count(*) from unnest(array[${list}]) as zone where zone not in (select name from pg_timezone_names)`)).toBe('0')
  })

  it('the service saves the zone on its own, and refuses a made-up one before asking the database', async () => {
    const saved = await studentService.updateStudentTimeZone('Europe/Berlin')
    expect(saved.timeZone).toBe('Europe/Berlin')
    await expect(studentService.updateStudentTimeZone('Mars/Olympus')).rejects.toThrow('Choose a time zone from the list.')
    expect((await studentService.getCurrentStudent()).timeZone).toBe('Europe/Berlin')
  })
})
