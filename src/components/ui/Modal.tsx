import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

export interface ModalProps {
  open: boolean
  /** Called on Escape, backdrop click and the close button. */
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  /** Buttons row at the bottom, right-aligned (stacked on phones). */
  footer?: ReactNode
  size?: 'md' | 'lg'
}

const sizeClasses = { md: 'max-w-lg', lg: 'max-w-2xl' } as const

/**
 * Dialog built on the native `<dialog>` element (`showModal()`), so the browser
 * traps focus, closes on Escape and returns focus when it closes.
 * The content is only rendered while open. An element with `data-autofocus`
 * receives focus when the dialog opens (otherwise the close button does).
 */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressStartedOnBackdrop = useRef(false)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // Lock page scroll while open (same behavior as the mobile sidebar drawer)
  useEffect(() => {
    if (!open) return
    const previous = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = previous
    }
  }, [open])

  return (
    // The <dialog> fills the screen and centers the panel. A click on it outside the panel closes it
    // (only if the press also started there, so selecting text and releasing outside doesn't close).
    // Keyboard users close with Escape, which the browser handles natively.
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault() // let React state close it, so `open` stays the single source of truth
        onClose()
      }}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressStartedOnBackdrop.current && event.target === event.currentTarget) onClose()
      }}
      className="m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-transparent p-4 backdrop:bg-backdrop open:flex sm:p-6"
    >
      {open && (
        <div
          className={cn(
            'flex max-h-full w-full flex-col rounded-overlay border border-line bg-surface text-ink shadow-overlay',
            sizeClasses[size],
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 id={titleId} className="text-h2 text-ink">
                {title}
              </h2>
              {description && (
                <div id={descriptionId} className="mt-0.5 text-sm text-ink-muted">
                  {description}
                </div>
              )}
            </div>
            <Button variant="ghost" size="sm" icon={X} aria-label="Close" onClick={onClose} className="-mr-2 shrink-0" />
          </div>

          <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

          {footer && (
            <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}
