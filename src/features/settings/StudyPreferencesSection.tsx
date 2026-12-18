import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { formatDuration } from '@/lib/dates'
import { STUDY_TIME_RANGES, STUDY_TIMES, studyTimeHours, WEEKDAY_LABEL } from '@/lib/studyTimes'
import { orderedWeekdays, WEEK_START_LABEL, WEEK_STARTS } from '@/lib/weekStart'
import type { StudyPreferences, WeekStart } from '@/types'
import {
  courseHoursNote,
  DAILY_HOURS_MAX,
  DAILY_HOURS_MIN,
  DAILY_HOURS_STEP,
  preferencesToValues,
  samePreferences,
  SESSION_LENGTH_OPTIONS,
  toPreferences,
  validatePreferences,
  type PreferencesValues,
} from './settingsForm'
import { SettingsSection } from './SettingsSection'
import { ToggleChip } from '@/components/ui/ToggleChip'

interface StudyPreferencesSectionProps {
  preferences: StudyPreferences
  /** All courses' weekly study targets together, in hours (D-064). */
  courseHours: number
  /** Saves; shows its own toast and throws on failure. */
  onSave: (preferences: StudyPreferences) => Promise<void>
  onDirtyChange: (dirty: boolean) => void
}

const FORM_ID = 'settings-study-form'

/** Shown under “Week starts on” while a new start day is unsaved (no dialog). */
const WEEK_START_CHANGE_NOTE = 'Weeks you’ve already studied keep their old start day.'

/** Daily target, preferred times, session length and study days, saved with "Save changes". */
export function StudyPreferencesSection({ preferences, courseHours, onSave, onDirtyChange }: StudyPreferencesSectionProps) {
  const saved = preferencesToValues(preferences)
  const [values, setValues] = useState<PreferencesValues>(saved)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  const dirty = !samePreferences(values, saved)
  const errors = submitted ? validatePreferences(values) : {}
  const hoursNote = courseHoursNote(values, courseHours)

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const toggle = <T extends string>(list: T[], item: T) =>
    list.includes(item) ? list.filter((value) => value !== item) : [...list, item]

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    const found = validatePreferences(values)
    const firstInvalid = (['dailyStudyHours', 'preferredStudyTimes', 'maxSessionMinutes', 'studyDays'] as const).find(
      (field) => found[field],
    )
    if (firstInvalid) {
      document.getElementById(`study-${firstInvalid}`)?.focus()
      return
    }
    setSaving(true)
    try {
      const next = toPreferences(values)
      await onSave(next)
      setValues(preferencesToValues(next))
      setSubmitted(false)
    } catch {
      // The toast explains it; the changes stay in the form
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => {
    setValues(saved)
    setSubmitted(false)
  }

  return (
    <SettingsSection
      id="settings-study"
      title="Study preferences"
      description="Your study schedule will use these to plan sessions around your day."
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
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="study-dailyStudyHours"
            label="Daily study target (hours)"
            type="number"
            inputMode="decimal"
            min={DAILY_HOURS_MIN}
            max={DAILY_HOURS_MAX}
            step={DAILY_HOURS_STEP}
            value={values.dailyStudyHours}
            onChange={(event) => setValues((current) => ({ ...current, dailyStudyHours: event.target.value }))}
            error={errors.dailyStudyHours}
            hint={`Between ${DAILY_HOURS_MIN} and ${DAILY_HOURS_MAX} hours, in half hours.`}
          />
          <Select
            id="study-maxSessionMinutes"
            label="Longest focused session"
            value={values.maxSessionMinutes}
            onChange={(event) => setValues((current) => ({ ...current, maxSessionMinutes: event.target.value }))}
            error={errors.maxSessionMinutes}
            hint="Longer study blocks are split with breaks."
          >
            {SESSION_LENGTH_OPTIONS.map((minutes) => (
              <option key={minutes} value={String(minutes)}>
                {formatDuration(minutes)}
              </option>
            ))}
          </Select>
        </div>

        <fieldset aria-describedby={errors.preferredStudyTimes ? 'study-times-error' : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-ink">Preferred study times</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STUDY_TIMES.map((time, index) => (
              <ToggleChip
                key={time}
                id={index === 0 ? 'study-preferredStudyTimes' : undefined}
                pressed={values.preferredStudyTimes.includes(time)}
                onToggle={() =>
                  setValues((current) => ({ ...current, preferredStudyTimes: toggle(current.preferredStudyTimes, time) }))
                }
                label={STUDY_TIME_RANGES[time].label}
                hint={studyTimeHours(time)}
                invalid={Boolean(errors.preferredStudyTimes)}
              />
            ))}
          </div>
          {errors.preferredStudyTimes ? (
            <p id="study-times-error" className="mt-1.5 text-xs text-danger">
              {errors.preferredStudyTimes}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-ink-muted">Choose one or more.</p>
          )}
        </fieldset>

        <fieldset aria-describedby={errors.studyDays ? 'study-days-error' : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-ink">Study days</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {orderedWeekdays(values.weekStart).map((day, index) => (
              <ToggleChip
                key={day}
                id={index === 0 ? 'study-studyDays' : undefined}
                pressed={values.studyDays.includes(day)}
                onToggle={() => setValues((current) => ({ ...current, studyDays: toggle(current.studyDays, day) }))}
                label={WEEKDAY_LABEL[day].short}
                ariaLabel={WEEKDAY_LABEL[day].long}
                invalid={Boolean(errors.studyDays)}
              />
            ))}
          </div>
          {errors.studyDays ? (
            <p id="study-days-error" className="mt-1.5 text-xs text-danger">
              {errors.studyDays}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-ink-muted">Choose one or more.</p>
          )}
        </fieldset>

        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <Select
            id="study-weekStart"
            label="Week starts on"
            value={values.weekStart}
            onChange={(event) => setValues((current) => ({ ...current, weekStart: event.target.value as WeekStart }))}
            error={errors.weekStart}
            hint="This week, weekly targets and teaching weeks start on this day."
          >
            {WEEK_STARTS.map((start) => (
              <option key={start} value={start}>
                {WEEK_START_LABEL[start]}
              </option>
            ))}
          </Select>
          {/* Always rendered, so screen readers announce the line when it appears */}
          <p role="status" className="text-xs text-ink-muted empty:hidden">
            {values.weekStart !== saved.weekStart ? WEEK_START_CHANGE_NOTE : ''}
          </p>
        </div>

        {hoursNote && <p className="text-sm text-ink-muted tabular-nums">{hoursNote}</p>}
      </form>
    </SettingsSection>
  )
}
