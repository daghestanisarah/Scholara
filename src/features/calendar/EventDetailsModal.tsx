import { Pencil, Trash2 } from 'lucide-react'
import { AcademicEventDetails } from '@/components/calendar/AcademicEventDetails'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { AcademicEvent, Course } from '@/types'

interface EventDetailsModalProps {
  /** The date shown; the dialog is open while it is set. */
  event: AcademicEvent | undefined
  course?: Course
  weekOne: Date | null
  now: Date
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}

/** One date's details on the Semester calendar, with Edit and Delete. */
export function EventDetailsModal({ event, course, weekOne, now, onClose, onEdit, onDelete }: EventDetailsModalProps) {
  return (
    <Modal
      open={event !== undefined}
      onClose={onClose}
      title={event?.title ?? ''}
      footer={
        <>
          <Button variant="ghost" icon={Trash2} onClick={onDelete} className="text-danger hover:bg-danger-soft hover:text-danger sm:mr-auto">
            Delete
          </Button>
          <Button variant="secondary" icon={Pencil} onClick={onEdit}>
            Edit
          </Button>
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
