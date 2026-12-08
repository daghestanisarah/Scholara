import { CircleCheck, TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/cn'

export type ToastTone = 'success' | 'warning' | 'danger'

export interface ToastMessage {
  tone: ToastTone
  message: string
  /** Optional text button, e.g. "Undo". */
  action?: { label: string; onClick: () => void }
  /** Hide after a few seconds like a success toast (e.g. a minor warning). */
  autoHide?: boolean
}

interface ToastProps {
  /** Nothing is shown while null. Use `useToast()` for the state and auto-hide. */
  toast: ToastMessage | null
  onDismiss: () => void
}

/**
 * Short confirmation or problem message, fixed bottom-right (full width on phones).
 * Success = white with a green check; warnings and errors use their soft status background.
 */
export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null
  return (
    <div
      role={toast.tone === 'success' ? 'status' : 'alert'}
      className={cn(
        'fixed inset-x-4 bottom-4 z-40 flex items-start gap-3 rounded-control border px-4 py-3 text-sm shadow-overlay sm:right-6 sm:left-auto sm:max-w-md',
        toast.tone === 'success' && 'border-success-soft bg-surface text-ink',
        toast.tone === 'warning' && 'border-warning-soft bg-warning-soft text-warning',
        toast.tone === 'danger' && 'border-danger-soft bg-danger-soft text-danger',
      )}
    >
      {toast.tone === 'success' ? (
        <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
      ) : (
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      )}
      <p className="min-w-0 flex-1">{toast.message}</p>
      {toast.action && (
        <button
          type="button"
          onClick={toast.action.onClick}
          className="shrink-0 rounded-md px-1.5 font-medium text-primary-600 transition-colors hover:bg-primary-50 hover:text-primary-700"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="shrink-0 rounded-md p-0.5 transition-colors hover:bg-canvas"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}
