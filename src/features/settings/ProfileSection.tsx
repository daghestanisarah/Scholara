import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { CREDIT_SYSTEM_LABEL, CREDIT_SYSTEMS } from '@/lib/courses'
import { academicYearLabel, ACADEMIC_YEARS, displayFullName } from '@/lib/student'
import { timeZoneLabel } from '@/lib/timeZone'
import { TimeZoneNotice } from '@/features/timeZone/TimeZoneNotice'
import type { StudentProfilePatch } from '@/services/studentService'
import type { Student } from '@/types'
import {
  PROFILE_FIELDS,
  profileToValues,
  sameProfile,
  toProfilePatch,
  validateProfile,
  type ProfileField,
  type ProfileValues,
} from './settingsForm'
import { ProfilePhoto } from './ProfilePhoto'
import { SettingsSection } from './SettingsSection'

interface ProfileSectionProps {
  student: Student
  /** The time zones on offer (D-068); null = not known (the browser's check only). */
  timeZones: string[] | null
  /** The device notice's "Use Berlin": saves only the zone; shows its own toast and throws on failure. */
  onUseDeviceZone: (zone: string) => Promise<void>
  /** Saves and returns the saved student; shows its own toast and throws on failure (the form then keeps the changes). */
  onSave: (patch: StudentProfilePatch) => Promise<Student>
  onDirtyChange: (dirty: boolean) => void
  /** The photo saves on its own (not with Save changes). Both show their own toast and throw on failure. */
  onUploadPhoto: (dataUrl: string) => Promise<void>
  onRemovePhoto: () => Promise<void>
}

const FORM_ID = 'settings-profile-form'
const fieldId = (field: ProfileField) => `profile-${field}`

/** Profile details the student types in, saved with "Save changes". */
export function ProfileSection({ student, timeZones, onUseDeviceZone, onSave, onDirtyChange, onUploadPhoto, onRemovePhoto }: ProfileSectionProps) {
  const saved = profileToValues(student)
  const [values, setValues] = useState<ProfileValues>(saved)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  // The zone can be saved on its own (the device notice): the field follows, other typed values stay
  const [savedZone, setSavedZone] = useState(student.timeZone)
  if (student.timeZone !== savedZone) {
    setSavedZone(student.timeZone)
    setValues((current) => ({ ...current, timeZone: student.timeZone }))
  }
  const zoneChoices = timeZones ?? undefined

  const dirty = !sameProfile(values, saved)
  const errors = submitted ? validateProfile(values, zoneChoices) : {}

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const set = (field: ProfileField) => (value: string) => setValues((current) => ({ ...current, [field]: value }))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    const found = validateProfile(values, zoneChoices)
    const firstInvalid = PROFILE_FIELDS.find((field) => found[field])
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid))?.focus()
      return
    }
    setSaving(true)
    try {
      // The saved values, not the typed ones: a new email may still wait for its confirmation (D-058)
      setValues(profileToValues(await onSave(toProfilePatch(values))))
      setSubmitted(false)
    } catch {
      // The toast explains it; the typed values stay so nothing is lost
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => {
    setValues(saved)
    setSubmitted(false)
  }

  const text = (field: ProfileField, label: string, extra: { hint?: string; type?: string; autoComplete?: string } = {}) => (
    <Input
      id={fieldId(field)}
      label={label}
      value={values[field]}
      onChange={(event) => set(field)(event.target.value)}
      error={errors[field]}
      hint={extra.hint}
      type={extra.type}
      autoComplete={extra.autoComplete}
    />
  )

  return (
    <SettingsSection
      id="settings-profile"
      title="Profile"
      description="Your name and study details, shown across Scholara."
      footer={
        <>
          {dirty && <p className="text-xs text-ink-muted sm:mr-auto">You have unsaved changes.</p>}
          <Button variant="ghost" onClick={cancel} disabled={!dirty || saving}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={!dirty} loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <ProfilePhoto
        name={displayFullName(student)}
        photo={student.avatarUrl}
        onUpload={onUploadPhoto}
        onRemove={onRemovePhoto}
      />

      <TimeZoneNotice timeZone={student.timeZone} onUseDeviceZone={onUseDeviceZone} />

      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        {text('firstName', 'First name', { autoComplete: 'given-name' })}
        {text('lastName', 'Last name', { autoComplete: 'family-name' })}
        {text('preferredName', 'Preferred name (optional)', {
          hint: 'Used in greetings instead of your first name.',
          autoComplete: 'nickname',
        })}
        {text('email', 'Email', {
          type: 'email',
          autoComplete: 'email',
          hint: student.pendingEmail
            ? `Changing to ${student.pendingEmail}: open the confirmation links we sent to both addresses.`
            : undefined,
        })}
        {text('studentNumber', 'Student number')}
        {text('university', 'University', { autoComplete: 'organization' })}
        {text('faculty', 'Faculty')}
        {text('major', 'Major')}
        <Select
          id={fieldId('academicYear')}
          label="Year of study"
          value={values.academicYear}
          onChange={(event) => set('academicYear')(event.target.value)}
          error={errors.academicYear}
        >
          <option value="">Choose your year</option>
          {ACADEMIC_YEARS.map((year) => (
            <option key={year} value={String(year)}>
              {academicYearLabel(year)}
            </option>
          ))}
        </Select>
        {text('semester', 'Semester', { hint: 'For example “Fall 2026”.' })}
        <Select
          id={fieldId('creditSystem')}
          label="Credit system"
          value={values.creditSystem}
          onChange={(event) => set('creditSystem')(event.target.value)}
          error={errors.creditSystem}
          hint="How your courses count. Changing it keeps the credits you entered."
        >
          {CREDIT_SYSTEMS.map((system) => (
            <option key={system} value={system}>
              {CREDIT_SYSTEM_LABEL[system]}
            </option>
          ))}
        </Select>
        <Input
          id={fieldId('timeZone')}
          label="Time zone"
          list="profile-time-zone-options"
          autoComplete="off"
          spellCheck={false}
          value={values.timeZone}
          onChange={(event) => set('timeZone')(event.target.value)}
          error={errors.timeZone}
          hint="Type a city to search. Today, this week and your deadlines follow this time zone."
        />
        <datalist id="profile-time-zone-options">
          {(timeZones ?? [student.timeZone]).map((zone) => (
            <option key={zone} value={zone}>
              {timeZoneLabel(zone)}
            </option>
          ))}
        </datalist>
      </form>
    </SettingsSection>
  )
}
