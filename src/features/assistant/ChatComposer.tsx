import { useId, useRef, type FormEvent, type KeyboardEvent, type Ref } from 'react'
import { SendHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { fieldControlClasses } from '@/components/ui/fieldControl'
import { useKeepFocusedInView } from '@/hooks/useKeepFocusedInView'
import { useScrollEdges } from '@/hooks/useScrollEdges'
import { cn } from '@/lib/cn'
import type { AssistantAction } from '@/types'
import {
  ACTION_LABEL,
  MESSAGE_MAX_LENGTH,
  STUDY_TOOLS,
  type StudyToolAction,
} from './assistantOptions'

interface ChatComposerProps {
  value: string
  onChange: (value: string) => void
  /** The action the next message is sent with (`chat` = a normal question). */
  mode: AssistantAction
  onClearMode: () => void
  placeholder: string
  /** A material is selected (enables Summarize and Ask about this material). */
  hasMaterial: boolean
  onTool: (action: StudyToolAction) => void
  onSend: () => void
  /** Saving the student's message. */
  sending: boolean
  /** The assistant is still answering the previous message. */
  waiting: boolean
  error: string | null
  textareaRef: Ref<HTMLTextAreaElement>
}

/** Why Summarize / Ask about this material are disabled (their tooltip and accessible description). */
const NEEDS_MATERIAL_REASON = 'Choose a material under Context first.'

/**
 * Study tools and the message box (Enter sends, Shift+Enter adds a line). D-036: the tools are one row
 * of small buttons (on phones it scrolls sideways, with edge fades while more is hidden); the
 * keyboard hint sits at the end of that row and is visually hidden on phones and short windows.
 */
export function ChatComposer({
  value,
  onChange,
  mode,
  onClearMode,
  placeholder,
  hasMaterial,
  onTool,
  onSend,
  sending,
  waiting,
  error,
  textareaRef,
}: ChatComposerProps) {
  const hintId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  useKeepFocusedInView(rootRef)
  const toolHintId = useId()
  const toolsRef = useRef<HTMLDivElement>(null)
  const toolsEdges = useScrollEdges(toolsRef)
  const busy = sending || waiting
  const canSend = value.trim() !== '' && !busy

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift+Enter adds a line. Ignore Enter while an IME is composing (e.g. Arabic/Japanese input).
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (canSend) onSend()
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (canSend) onSend()
  }

  const lineCount = value.split('\n').length

  return (
    <div ref={rootRef} className="space-y-2 border-t border-line px-4 py-3 sm:px-5 short:py-2.5">
      <div className="flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          {/* Phones: one sideways-scrolling row (padding keeps focus outlines inside the scroll box) */}
          <div
            ref={toolsRef}
            role="group"
            aria-label="Study tools"
            className="-m-1 flex scroll-px-1 gap-1.5 overflow-x-auto p-1 sm:flex-wrap"
            // Keyboard: a tool that is scrolled out of the row comes into view when it gets focus
            onFocus={(event) => event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
          >
            {STUDY_TOOLS.map((tool) => {
              const needsMaterial = tool.needsMaterial && !hasMaterial
              return (
                <Button
                  key={tool.action}
                  variant="secondary"
                  size="sm"
                  icon={tool.icon}
                  disabled={needsMaterial || busy}
                  title={needsMaterial ? NEEDS_MATERIAL_REASON : undefined}
                  aria-describedby={needsMaterial ? toolHintId : undefined}
                  onClick={() => onTool(tool.action)}
                  className="shrink-0"
                >
                  {tool.label}
                </Button>
              )
            })}
          </div>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-y-0 -left-1 w-10 bg-linear-to-r from-surface to-transparent transition-opacity duration-150',
              toolsEdges.start ? 'opacity-100' : 'opacity-0',
            )}
          />
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-y-0 -right-1 w-10 bg-linear-to-l from-surface to-transparent transition-opacity duration-150',
              toolsEdges.end ? 'opacity-100' : 'opacity-0',
            )}
          />
          {!hasMaterial && (
            <span id={toolHintId} className="sr-only">
              {NEEDS_MATERIAL_REASON}
            </span>
          )}
        </div>
        {/* Keyboard hint: also the message box's description, so screen readers always get it */}
        <p id={hintId} className="max-w-40 shrink-0 text-right text-xs text-ink-muted max-sm:sr-only short:sr-only">
          {waiting ? (
            'Waiting for the response…'
          ) : (
            <>
              <kbd className="font-sans font-medium">Enter</kbd> to send ·{' '}
              <kbd className="font-sans font-medium">Shift + Enter</kbd> for a new line
            </>
          )}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-1.5">
        {mode !== 'chat' && (
          <div className="flex">
            <span className="inline-flex items-center gap-1 rounded-md bg-primary-50 py-0.5 pr-1 pl-2 text-xs font-medium text-primary-700">
              {ACTION_LABEL[mode]}
              <button
                type="button"
                onClick={onClearMode}
                aria-label={`Stop using ${ACTION_LABEL[mode]}`}
                className="rounded p-0.5 transition-colors hover:bg-primary-100"
              >
                <X aria-hidden="true" className="size-3" />
              </button>
            </span>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label="Message to the AI Assistant"
            aria-describedby={hintId}
            maxLength={MESSAGE_MAX_LENGTH}
            // Grows with its content up to 6 lines (max-h-36), then scrolls
            rows={Math.min(6, Math.max(1, lineCount))}
            className={cn('field-sizing-content max-h-36 min-h-10 resize-none py-2', fieldControlClasses())}
          />
          <Button type="submit" icon={SendHorizontal} aria-label="Send message" loading={sending} disabled={!canSend} />
        </div>
        {value.length > MESSAGE_MAX_LENGTH - 500 && (
          <p className="text-right text-xs text-ink-muted tabular-nums">
            {value.length}/{MESSAGE_MAX_LENGTH}
          </p>
        )}
      </form>
    </div>
  )
}
