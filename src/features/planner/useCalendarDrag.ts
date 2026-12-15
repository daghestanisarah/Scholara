/**
 * Drag-and-drop for the weekly calendar, built on Pointer Events (no library):
 * - drag a "To Schedule" item onto a day and time,
 * - move an existing session to another day or time,
 * - resize a session by dragging its bottom edge.
 *
 * Mouse and pen start dragging after a few pixels. Touch (D-049): a long press (~400 ms) picks a
 * session up, then the finger moves or resizes it; a tap still opens it and a swipe still scrolls,
 * because the page only stops scrolling once a session is picked up. "To Schedule" items aren't
 * dragged by touch (they have Schedule). Every drag action also has a form-based (keyboard-friendly)
 * alternative: Move and Edit in the session's details.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import type { StudySession } from '@/types'
import type { PlannerItem } from './plannerSelectors'
import {
  atMinutes,
  clamp,
  durationMinutes,
  MAX_SESSION_MINUTES,
  MIN_SESSION_MINUTES,
  MINUTES_PER_DAY,
  minutesAtOffset,
  minutesOfDay,
  snapMinutes,
  dayIndexInWeek,
  type HourRange,
} from './plannerTime'

export type DragSource =
  | { kind: 'move'; session: StudySession; /** Where in the block it was grabbed, in minutes from its start. */ grabOffsetMinutes: number }
  | { kind: 'resize'; session: StudySession }
  | { kind: 'item'; item: PlannerItem; minutes: number }

/** Where the block would land if released now. */
export interface DropTarget {
  dayIndex: number
  startMinutes: number
  minutes: number
  /** False when the drop isn't allowed (it would start in the past). */
  valid: boolean
}

export interface DragState {
  source: DragSource
  /** Null while the pointer is outside the calendar (releasing there cancels). */
  target: DropTarget | null
  pointer: { x: number; y: number }
}

export interface DropResult {
  source: DragSource
  start: Date
  end: Date
}

interface CalendarDragOptions {
  /** The element that holds the 7 day columns (exactly the visible hour range tall). */
  gridRef: RefObject<HTMLElement | null>
  days: Date[]
  range: HourRange
  now: Date
  onDrop: (result: DropResult) => void
  /** Called when the block is released somewhere it can't go. */
  onInvalidDrop: (source: DragSource) => void
}

/** The pointer must move this far before a press becomes a drag (smaller = a click). */
const DRAG_THRESHOLD_PX = 4
/** Touch: holding this long picks the session up (D-049)… */
export const LONG_PRESS_MS = 400
/** …unless the finger moved this far first (then it's a swipe, and the page scrolls). */
const TOUCH_SLOP_PX = 8
/** Auto-scroll the page when the pointer is this close to the top/bottom of the window. */
const EDGE_PX = 56
const SCROLL_STEP_PX = 14

export function useCalendarDrag(options: CalendarDragOptions) {
  const optionsRef = useRef(options)
  useLayoutEffect(() => {
    optionsRef.current = options
  })
  const [drag, setDrag] = useState<DragState | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  /** A session picked up by touch: the page mustn't scroll under the finger. */
  const touchDraggingRef = useRef(false)

  // Stop listening if the page unmounts mid-drag
  useEffect(() => () => cancelRef.current?.(), [])

  // Touch: block scrolling only while a session is picked up. The listener must exist (and not be
  // passive) before the finger lands, or the browser may already have decided to scroll.
  useEffect(() => {
    const blockScroll = (event: TouchEvent) => {
      if (touchDraggingRef.current && event.cancelable) event.preventDefault()
    }
    document.addEventListener('touchmove', blockScroll, { passive: false })
    return () => document.removeEventListener('touchmove', blockScroll)
  }, [])

  const begin = useCallback((event: ReactPointerEvent, source: DragSource) => {
    const touch = event.pointerType === 'touch'
    if (event.button !== 0 || (touch && source.kind === 'item')) return
    if (event.pointerType === 'mouse') event.preventDefault() // no text selection while dragging
    cancelRef.current?.()

    const origin = { x: event.clientX, y: event.clientY }
    let pointer = origin
    let active = false
    let target: DropTarget | null = null
    let frame = 0
    let holdTimer = 0

    const update = () => {
      target = computeTarget(source, pointer, optionsRef.current)
      setDrag({ source, target, pointer })
    }

    const autoScroll = () => {
      const delta = pointer.y < EDGE_PX ? -SCROLL_STEP_PX : pointer.y > window.innerHeight - EDGE_PX ? SCROLL_STEP_PX : 0
      if (delta !== 0) {
        window.scrollBy(0, delta)
        update()
      }
      frame = requestAnimationFrame(autoScroll)
    }

    const activate = () => {
      active = true
      touchDraggingRef.current = touch
      document.documentElement.classList.add('select-none', 'cursor-grabbing')
      frame = requestAnimationFrame(autoScroll)
      update()
    }

    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('contextmenu', preventMenu)
      window.clearTimeout(holdTimer)
      cancelAnimationFrame(frame)
      touchDraggingRef.current = false
      document.documentElement.classList.remove('select-none', 'cursor-grabbing')
      cancelRef.current = null
      setDrag(null)
    }

    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return // another finger
      pointer = { x: moveEvent.clientX, y: moveEvent.clientY }
      if (!active) {
        const distance = Math.hypot(pointer.x - origin.x, pointer.y - origin.y)
        if (touch) {
          if (distance > TOUCH_SLOP_PX) stop() // a swipe: let the page scroll
          return
        }
        if (distance < DRAG_THRESHOLD_PX) return
        activate()
        return
      }
      update()
    }

    // A long press would open the browser's menu (or select text) instead of picking the session up
    const preventMenu = (menuEvent: Event) => menuEvent.preventDefault()

    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== event.pointerId) return
      const wasActive = active
      const finalTarget = target
      stop()
      if (!wasActive) return // a plain click: the element's onClick handles it
      suppressNextClick()
      if (!finalTarget) return // released outside the calendar: cancelled
      const { days, onDrop, onInvalidDrop } = optionsRef.current
      if (!finalTarget.valid) {
        onInvalidDrop(source)
        return
      }
      const day = days[finalTarget.dayIndex]
      onDrop({
        source,
        start: atMinutes(day, finalTarget.startMinutes),
        end: atMinutes(day, finalTarget.startMinutes + finalTarget.minutes),
      })
    }

    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== 'Escape' || !active) return
      keyEvent.preventDefault()
      stop()
      // The button is still held: ignore the click that follows its release
      window.addEventListener('pointerup', suppressNextClick, { once: true })
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('keydown', onKeyDown)
    if (touch) {
      window.addEventListener('contextmenu', preventMenu)
      holdTimer = window.setTimeout(activate, LONG_PRESS_MS)
    }
    cancelRef.current = stop
  }, [])

  return { drag, begin }
}

/** Swallows the click the browser fires right after a drag ends, so it doesn't open a form. */
function suppressNextClick() {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation()
    event.preventDefault()
  }
  window.addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
}

function computeTarget(
  source: DragSource,
  pointer: { x: number; y: number },
  { gridRef, days, range, now }: CalendarDragOptions,
): DropTarget | null {
  const grid = gridRef.current
  if (!grid) return null
  const rect = grid.getBoundingClientRect()
  const pointerMinutes = minutesAtOffset(pointer.y - rect.top, range)
  const rangeStart = range.startHour * 60
  const rangeEnd = range.endHour * 60

  if (source.kind === 'resize') {
    const { session } = source
    const start = minutesOfDay(session.start)
    const currentEnd = start + durationMinutes(session)
    const maxEnd = Math.min(start + MAX_SESSION_MINUTES, MINUTES_PER_DAY, Math.max(rangeEnd, currentEnd))
    const end = clamp(snapMinutes(pointerMinutes), start + MIN_SESSION_MINUTES, maxEnd)
    // The start doesn't change, so a resize is always allowed
    return { dayIndex: dayIndexInWeek(session.start, days[0]), startMinutes: start, minutes: end - start, valid: true }
  }

  const inside = pointer.x >= rect.left && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom
  if (!inside) return null

  const minutes = source.kind === 'move' ? durationMinutes(source.session) : source.minutes
  const grabOffset = source.kind === 'move' ? source.grabOffsetMinutes : 0
  const dayIndex = clamp(Math.floor(((pointer.x - rect.left) / rect.width) * 7), 0, 6)
  const startMinutes = Math.max(rangeStart, Math.min(snapMinutes(pointerMinutes - grabOffset), rangeEnd - minutes))
  const start = atMinutes(days[dayIndex], startMinutes)
  const unchanged = source.kind === 'move' && start.getTime() === new Date(source.session.start).getTime()
  return { dayIndex, startMinutes, minutes, valid: unchanged || start >= now }
}
