/** Form validation: planner sessions, Settings, sign-in/up and web addresses. */
import { describe, expect, it } from 'vitest'
import { validateNewPassword, validateResetEmail, validateSignIn, validateSignUp, type SignUpValues } from '@/features/auth/authForm'
import { newSessionValues, sessionToValues, startRepeating, validateSessionForm, valuesToRule, valuesToTimes, withDate, type SessionFormValues } from '@/features/planner/sessionForm'
import {
  courseHoursNote, normalizeSiteUrl, samePreferences, sameProfile, toPreferences, validateConnectMoodle, validatePreferences, validateProfile,
  type PreferencesValues, type ProfileValues,
} from '@/features/settings/settingsForm'
import { EMAIL_PATTERN, normalizeUrl } from '@/lib/validation'
import { at, session } from '../factories'

describe('normalizeUrl / EMAIL_PATTERN', () => {
  it.each([
    ['example.com/page', 'https://example.com/page'],
    ['  http://moodle.uni.edu  ', 'http://moodle.uni.edu/'],
    ['https://Moodle.Uni.edu/course?id=1', 'https://moodle.uni.edu/course?id=1'],
  ])('accepts %j', (input, expected) => expect(normalizeUrl(input)).toBe(expected))
  it.each([[''], ['notes'], ['two words.com'], ['ftp://files.uni.edu'], ['javascript:alert(1)'], ['.uni.edu'], ['uni.']])(
    'rejects %j',
    (input) => expect(normalizeUrl(input)).toBeNull(),
  )
  it('checks email shape loosely', () => {
    expect(EMAIL_PATTERN.test('name@university.edu')).toBe(true)
    expect(EMAIL_PATTERN.test('name@university')).toBe(false)
    expect(EMAIL_PATTERN.test('na me@uni.edu')).toBe(false)
  })
})

describe('study session form: repeating (D-048)', () => {
  const now = new Date(2026, 11, 9, 9, 0)
  const base: SessionFormValues = {
    courseId: 'c1', itemKey: '', title: 'Heaps', date: '2026-12-14', startTime: '18:00', duration: '90', notes: '',
    repeat: 'none', weekdays: [], until: '', skipNoClassDays: true,
  }

  it('turning it on picks the session’s weekday and the default end; a new date moves a single day along', () => {
    const on = startRepeating(base, '1', () => '2027-02-01')
    expect(on).toMatchObject({ repeat: '1', weekdays: ['monday'], until: '2027-02-01' })
    expect(valuesToRule(on)).toEqual({ interval: 1, weekdays: ['monday'], until: '2027-02-01', skipNoClassDays: true })
    expect(withDate(on, '2026-12-15').weekdays).toEqual(['tuesday'])
    expect(withDate({ ...on, weekdays: ['monday', 'thursday'] }, '2026-12-15').weekdays).toEqual(['monday', 'thursday'])
    expect(valuesToRule(base)).toBeNull()
  })

  it('needs a day and an end within one semester', () => {
    const on = { ...base, repeat: '2' as const }
    expect(validateSessionForm(on, now, undefined, '2027-04-11')).toMatchObject({ weekdays: 'Choose at least one day.', until: 'Choose the last day.' })
    expect(validateSessionForm({ ...on, weekdays: ['monday'], until: '2026-12-01' }, now).until).toBe('Choose a day on or after the date.')
    expect(validateSessionForm({ ...on, weekdays: ['monday'], until: '2027-05-01' }, now, undefined, '2027-04-11').until).toBe(
      'Choose a day by Sun 11 Apr (one semester at most).',
    )
    expect(validateSessionForm({ ...on, weekdays: ['monday'], until: '2027-02-01' }, now, undefined, '2027-04-11')).toEqual({})
  })

  it('reads a repeating session’s rule back', () => {
    const occurrence = session({
      start: at(2026, 12, 14, 18), end: at(2026, 12, 14, 19, 30),
      repeat: { seriesId: 'x', slot: '2026-12-14', rule: { interval: 2, weekdays: ['monday', 'thursday'], until: '2027-02-01', skipNoClassDays: false } },
    })
    expect(sessionToValues(occurrence)).toMatchObject({ repeat: '2', weekdays: ['monday', 'thursday'], until: '2027-02-01', skipNoClassDays: false })
  })
})

describe('study session form', () => {
  const now = new Date(2026, 11, 9, 9, 0)
  const noRepeat = { repeat: 'none', weekdays: [], until: '', skipNoClassDays: true } as const
  const valid: SessionFormValues = {
    courseId: 'c1', itemKey: '', title: 'Graph algorithms', date: '2026-12-09', startTime: '10:00', duration: '60', notes: '', ...noRepeat, weekdays: [],
  }

  it('accepts a valid future session and converts it to times', () => {
    expect(validateSessionForm(valid, now)).toEqual({})
    expect(valuesToTimes(valid)).toEqual({ start: new Date(2026, 11, 9, 10), end: new Date(2026, 11, 9, 11) })
  })
  it('requires every field', () => {
    expect(validateSessionForm({ courseId: '', itemKey: '', title: ' ', date: '', startTime: '', duration: '', notes: '', ...noRepeat, weekdays: [] }, now)).toEqual({
      courseId: 'Choose a course.',
      title: 'Enter what you’ll study.',
      date: 'Choose a date.',
      startTime: 'Choose a start time.',
      duration: 'Choose a duration.',
    })
  })
  it('rejects impossible dates and times, lengths and over-long text', () => {
    const errors = validateSessionForm(
      { ...valid, title: 'x'.repeat(121), date: '2026-02-30', startTime: '24:10', duration: '400', notes: 'n'.repeat(501) },
      now,
    )
    expect(errors).toEqual({
      title: 'Keep the topic under 120 characters.',
      date: 'Enter a valid date.',
      startTime: 'Enter a valid time.',
      duration: 'Choose between 15 min and 6 h.',
      notes: 'Keep the notes under 500 characters.',
    })
  })
  it('must end by midnight', () => {
    expect(validateSessionForm({ ...valid, startTime: '23:30', duration: '60' }, now).duration).toBe('The session must end by midnight.')
  })
  it('may not start in the past, except an unchanged start or a completed session', () => {
    const past = { ...valid, startTime: '08:00' }
    expect(validateSessionForm(past, now).startTime).toBe('Choose a start time that isn’t in the past.')
    const original = session({ start: at(2026, 12, 9, 8), end: at(2026, 12, 9, 9) })
    expect(validateSessionForm({ ...past, title: 'Renamed' }, now, original)).toEqual({})
    expect(validateSessionForm({ ...past, startTime: '07:30' }, now, original).startTime).toBeDefined()
    expect(validateSessionForm({ ...past, startTime: '07:30' }, now, { ...original, status: 'completed' })).toEqual({})
  })
  it('prefills a new session from the clicked slot', () => {
    expect(newSessionValues({ day: new Date(2026, 11, 10), startMinutes: 14 * 60 + 30 })).toMatchObject({
      date: '2026-12-10', startTime: '14:30', duration: '60', courseId: '', itemKey: '',
    })
  })
})

describe('Settings forms', () => {
  const profile: ProfileValues = {
    firstName: 'Lina', lastName: 'Haddad', preferredName: '', email: 'lina@uni.edu', studentNumber: '', university: 'Uni',
    faculty: '', major: 'CS', academicYear: '3', semester: '',
  }
  it('validates the profile', () => {
    expect(validateProfile(profile)).toEqual({})
    // Only the name and email are required (a new account can save at once)
    expect(
      validateProfile({ ...profile, studentNumber: '', university: '', faculty: '', major: '', academicYear: '', semester: '' }),
    ).toEqual({})
    expect(validateProfile({ ...profile, firstName: '', lastName: '', email: '' })).toEqual({
      firstName: 'Enter your first name.',
      lastName: 'Enter your last name.',
      email: 'Enter your email address.',
    })
    expect(validateProfile({ ...profile, firstName: ' ', email: 'lina@', academicYear: '9', faculty: 'f'.repeat(101) })).toEqual({
      firstName: 'Enter your first name.',
      email: 'Enter a valid email address, e.g. name@university.edu.',
      academicYear: 'Choose your year of study.',
      faculty: 'Use at most 100 characters.',
    })
  })
  it('ignores trailing spaces when comparing', () => {
    expect(sameProfile(profile, { ...profile, major: 'CS ' })).toBe(true)
    expect(sameProfile(profile, { ...profile, major: 'SE' })).toBe(false)
  })

  const preferences: PreferencesValues = {
    dailyStudyHours: '2.5', preferredStudyTimes: ['evening', 'morning'], maxSessionMinutes: '60', studyDays: ['friday', 'monday'],
  }
  it('validates study preferences', () => {
    expect(validatePreferences(preferences)).toEqual({})
    expect(validatePreferences({ dailyStudyHours: '', preferredStudyTimes: [], maxSessionMinutes: '50', studyDays: [] })).toEqual({
      dailyStudyHours: 'Enter how many hours you want to study per day.',
      preferredStudyTimes: 'Choose at least one time of day.',
      maxSessionMinutes: 'Choose a session length.',
      studyDays: 'Choose at least one day.',
    })
    expect(validatePreferences({ ...preferences, dailyStudyHours: '9' }).dailyStudyHours).toBe('Choose between 0.5 and 8 hours.')
    expect(validatePreferences({ ...preferences, dailyStudyHours: '2.3' }).dailyStudyHours).toBe('Use whole or half hours, e.g. 2 or 2.5.')
  })

  it('compares the courses’ weekly targets with the daily target × study days (D-064)', () => {
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const
    const values = { ...preferences, dailyStudyHours: '4', studyDays: [...days] }
    expect(courseHoursNote(values, 21)).toBe('Your courses add up to 21 h a week; your study preferences allow about 24 h.')
    expect(courseHoursNote({ ...values, dailyStudyHours: '2' }, 22.5)).toBe('Your courses add up to 22.5 h a week; your study preferences allow about 12 h.')
    // Nothing to say: nearly the same, no targets, or fields not filled in
    expect([courseHoursNote(values, 23.5), courseHoursNote(values, 24.5)]).toEqual([null, null])
    expect(courseHoursNote(values, 0)).toBeNull()
    expect([courseHoursNote({ ...values, dailyStudyHours: '' }, 21), courseHoursNote({ ...values, studyDays: [] }, 21)]).toEqual([null, null])
  })
  it('keeps lists in display order and compares "3" with "3.0"', () => {
    expect(toPreferences(preferences)).toEqual({
      dailyStudyHours: 2.5, preferredStudyTimes: ['morning', 'evening'], maxSessionMinutes: 60, studyDays: ['monday', 'friday'],
    })
    expect(samePreferences({ ...preferences, dailyStudyHours: '3' }, { ...preferences, dailyStudyHours: '3.0' })).toBe(true)
    expect(samePreferences(preferences, { ...preferences, studyDays: ['monday', 'friday'] })).toBe(true)
    expect(samePreferences(preferences, { ...preferences, dailyStudyHours: '' })).toBe(false)
  })
  it('validates the Moodle connection', () => {
    expect(validateConnectMoodle({ siteUrl: 'moodle.uni.edu', username: 'lina.h' })).toEqual({})
    expect(validateConnectMoodle({ siteUrl: '', username: '' })).toEqual({
      siteUrl: 'Enter your university’s Moodle address.',
      username: 'Enter your Moodle username.',
    })
    expect(validateConnectMoodle({ siteUrl: 'moodle', username: 'lina h' })).toEqual({
      siteUrl: 'Enter a web address, e.g. moodle.university.edu.',
      username: 'A username can’t contain spaces.',
    })
    expect(normalizeSiteUrl('https://moodle.example.edu/')).toBe('https://moodle.example.edu')
    expect(normalizeSiteUrl('moodle.example.edu')).toBe('https://moodle.example.edu')
  })
})

describe('sign-in, sign-up and reset forms', () => {
  it('sign-in only checks presence and email format', () => {
    expect(validateSignIn({ email: 'lina@uni.edu', password: 'x' })).toEqual({})
    expect(validateSignIn({ email: '', password: '' })).toEqual({ email: 'Enter your email address.', password: 'Enter your password.' })
    expect(validateSignIn({ email: 'lina', password: 'x' }).email).toBe('Enter a valid email address, e.g. name@university.edu.')
  })

  const signUp: SignUpValues = {
    firstName: 'Lina', lastName: 'Haddad', email: 'lina@uni.edu', password: 'secret123', confirmPassword: 'secret123', acceptedTerms: true,
  }
  it('sign-up lists what the password still needs', () => {
    expect(validateSignUp(signUp)).toEqual({})
    expect(validateSignUp({ ...signUp, password: 'abc', confirmPassword: 'abc' }).password).toBe(
      'Your password needs at least 8 characters and a number.',
    )
    expect(validateSignUp({ ...signUp, password: '1234', confirmPassword: '1234' }).password).toBe(
      'Your password needs at least 8 characters and a letter.',
    )
    expect(validateSignUp({ ...signUp, password: '!!!', confirmPassword: '!!!' }).password).toBe(
      'Your password needs at least 8 characters, a letter and a number.',
    )
  })
  it('sign-up checks the other fields', () => {
    expect(validateSignUp({ firstName: '', lastName: ' ', email: '', password: '', confirmPassword: '', acceptedTerms: false })).toEqual({
      firstName: 'Enter your first name.',
      lastName: 'Enter your last name.',
      email: 'Enter your email address.',
      password: 'Create a password.',
      confirmPassword: 'Enter your password again.',
      acceptedTerms: 'Agree to the Terms and Privacy Policy to create an account.',
    })
    expect(validateSignUp({ ...signUp, confirmPassword: 'secret124' }).confirmPassword).toBe('The passwords don’t match.')
  })
  it('reset needs a valid email', () => {
    expect(validateResetEmail('lina@uni.edu')).toEqual({})
    expect(validateResetEmail(' ')).toEqual({ email: 'Enter your email address.' })
  })
  it('a new password (reset link) follows the sign-up rules', () => {
    expect(validateNewPassword({ password: 'secret123', confirmPassword: 'secret123' })).toEqual({})
    expect(validateNewPassword({ password: '', confirmPassword: '' })).toEqual({
      password: 'Create a password.',
      confirmPassword: 'Enter your password again.',
    })
    expect(validateNewPassword({ password: 'abcdefgh', confirmPassword: 'abcdefgi' })).toEqual({
      password: 'Your password needs a number.',
      confirmPassword: 'The passwords don’t match.',
    })
  })
})
