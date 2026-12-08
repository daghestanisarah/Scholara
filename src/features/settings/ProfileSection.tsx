import { useEffect, useState, type FormEvent } from 'react'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { academicYearLabel, ACADEMIC_YEARS, displayFullName } from '@/lib/student'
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
  /** Saves; shows its own toast and throws on failure (the form then keeps the changes). */
  onSave: (patch: StudentProfilePatch) => Promise<void>
  onDirtyChange: (dirty: boolean) => void
  /** The photo saves on its own (not with Save changes). Both show their own toast and throw on failure. */
  onUploadPhoto: (dataUrl: string) => Promise<void>
  onRemovePhoto: () => Promise<void>
}

const FORM_ID = 'settings-profile-form'
const fieldId = (field: ProfileField) => `profile-${field}`

/** Profile details the student types in, saved with "Save changes". */
export function ProfileSection({ student, onSave, onDirtyChange, onUploadPhoto, onRemovePhoto }: ProfileSectionProps) {
  const saved = profileToValues(student)
  const [values, setValues] = useState<ProfileValues>(saved)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  const dirty = !sameProfile(values, saved)
  const errors = submitted ? validateProfile(values) : {}

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const set = (field: ProfileField) => (value: string) => setValues((current) => ({ ...current, [field]: value }))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    const found = validateProfile(values)
    const firstInvalid = PROFILE_FIELDS.find((field) => found[field])
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid))?.focus()
      return
    }
    setSaving(true)
    try {
      const patch = toProfilePatch(values)
      await onSave(patch)
      setValues({ ...patch, academicYear: String(patch.academicYear) })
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

      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        {text('firstName', 'First name', { autoComplete: 'given-name' })}
        {text('lastName', 'Last name', { autoComplete: 'family-name' })}
        {text('preferredName', 'Preferred name (optional)', {
          hint: 'Used in greetings instead of your first name.',
          autoComplete: 'nickname',
        })}
        {text('email', 'Email', { type: 'email', autoComplete: 'email' })}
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
      </form>

      <p className="mt-5 flex items-start gap-2 text-xs text-ink-muted">
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        You enter these details yourself for now. Later they can be filled in from Moodle.
      </p>
    </SettingsSection>
  )
}
