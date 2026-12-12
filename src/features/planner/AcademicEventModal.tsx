import { Link } from 'react-router-dom'
import { CalendarRange } from 'lucide-react'
import { AcademicEventDetails } from '@/components/calendar/AcademicEventDetails'
import { Button } from '@/components/ui/Button'
import { buttonClasses } from '@/components/ui/buttonClasses'
import { Modal } from '@/components/ui/Modal'
import { calendarEventPath } from '@/routes/paths'
import type { AcademicEvent, Course } from '@/types'

interface AcademicEventModalProps {
  /** The date shown; the dialog is open while it is set. */
  event: AcademicEvent | undefined
  course?: Course
  weekOne: Date | null
  now: Date
  onClose: () => void
}

/** Read-only details of a semester date in the Study Planner; changes are made on the Semester calendar. */
export function AcademicEventModal({ event, course, weekOne, now, onClose }: AcademicEventModalProps) {
  return (
    <Modal
      open={event !== undefined}
      onClose={onClose}
      title={event?.title ?? ''}
      description="From your semester calendar"
      footer={
        <>
          {event && (
            <Link to={calendarEventPath(event.id)} className={buttonClasses({ variant: 'secondary' })}>
              <CalendarRange aria-hidden="true" className="size-4" />
              Open in Semester calendar
            </Link>
          )}
          <Button onClick={onClose} data-autofocus>
            Close
          </Button>
        </>
      }
    >
      {event && <AcademicEventDetails event={event} course={course} weekOne={weekOne} now={now} />}
    </Modal>
  )
}
