import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MoveRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { parseDateOnly, toDateOnly } from '@/lib/academicCalendar'
import { addDays, atMinutes, formatShortDate, minutesOfDay, startOfDay } from '@/lib/dates'
import type { StudySession } from '@/types'
import { durationMinutes } from './plannerTime'
import { toTimeInputValue } from './sessionForm'

/** The days offered: today and the next 13. */
export const MOVE_DAYS = 14
/** Start times step by this many minutes, like the calendar's snapping. */
export const MOVE_STEP_MINUTES = 15

interface MoveSessionFormProps {
  session: StudySession
  now: Date
  /** Hands the new time to the page, which checks overlaps and offers Undo, like a drag. */
  onMove: (start: Date, end: Date) => void
  onCancel: () => void
}

/**
 * Move without dragging (D-050): a day (today + 13) and a start time (15-minute steps); the length stays.
 * Works at every size, with the keyboard and screen readers; a series occurrence moves on its own.
 */
export function MoveSessionForm({ session, now, onMove, onCancel }: MoveSessionFormProps) {
  const today = startOfDay(now)
  const minutes = durationMinutes(session)
  const days = Array.from({ length: MOVE_DAYS }, (_, index) => addDays(today, index))
  const sessionDay = startOfDay(session.start)
  const [day, setDay] = useState(() => toDateOnly(days.some((d) => d.getTime() === sessionDay.getTime()) ? sessionDay : today))
  // Starts that still end the same day
  const times = Array.from({ length: Math.floor((24 * 60 - minutes) / MOVE_STEP_MINUTES) + 1 }, (_, index) => index * MOVE_STEP_MINUTES)
  const [start, setStart] = useState(() => Math.min(roundDown(minutesOfDay(session.start)), times[times.length - 1] ?? 0))
  const [error, setError] = useState<string | null>(null)
  const dayRef = useRef<HTMLSelectElement>(null)
  useEffect(() => dayRef.current?.focus(), [])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const startAt = atMinutes(parseDateOnly(day), start)
    if (startAt < now) {
      setError('Choose a time later than now.')
      return
    }
    onMove(startAt, new Date(startAt.getTime() + minutes * 60_000))
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Move session"
      className="space-y-3 rounded-control border border-line bg-canvas p-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Day"
          value={day}
          ref={dayRef}
          onChange={(event) => {
            setDay(event.target.value)
            setError(null)
          }}
        >
          {days.map((option, index) => (
            <option key={option.getTime()} value={toDateOnly(option)}>
              {index === 0 ? `Today, ${formatShortDate(option)}` : formatShortDate(option)}
            </option>
          ))}
        </Select>
        <Select
          label="Start time"
          value={start}
          error={error ?? undefined}
          onChange={(event) => {
            setStart(Number(event.target.value))
            setError(null)
          }}
        >
          {times.map((option) => (
            <option key={option} value={option}>
              {toTimeInputValue(option)}
            </option>
          ))}
        </Select>
      </div>
      <p className="text-sm text-ink-muted">
        Ends at {toTimeInputValue(start + minutes)}. The length stays the same.
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" icon={MoveRight}>
          Move session
        </Button>
      </div>
    </form>
  )
}

function roundDown(minutes: number): number {
  return Math.floor(minutes / MOVE_STEP_MINUTES) * MOVE_STEP_MINUTES
}
