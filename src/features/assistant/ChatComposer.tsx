import { useId, useRef, type FormEvent, type KeyboardEvent, type Ref } from 'react'
import { SendHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { fieldControlClasses } from '@/components/ui/fieldControl'
import { useKeepFocusedInView } from '@/hooks/useKeepFocusedInView'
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

/** Study tools and the message box (Enter sends, Shift+Enter adds a line). */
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
    <div ref={rootRef} className="space-y-3 border-t border-line px-4 py-3 sm:px-5 sm:py-4">
      <div>
        <div role="group" aria-label="Study tools" className="flex flex-wrap gap-1.5">
          {STUDY_TOOLS.map((tool) => {
            const disabled = (tool.needsMaterial && !hasMaterial) || busy
            return (
              <Button
                key={tool.action}
                variant="secondary"
                size="sm"
                icon={tool.icon}
                disabled={disabled}
                aria-describedby={tool.needsMaterial && !hasMaterial ? toolHintId : undefined}
                onClick={() => onTool(tool.action)}
              >
                {tool.label}
              </Button>
            )
          })}
        </div>
        {!hasMaterial && (
          <p id={toolHintId} className="mt-1.5 text-xs text-ink-muted">
            Select a material under Context to use Summarize and Ask about this material.
          </p>
        )}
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
            rows={Math.min(6, Math.max(1, lineCount))}
            className={cn('field-sizing-content max-h-40 min-h-10 resize-none py-2', fieldControlClasses())}
          />
          <Button type="submit" icon={SendHorizontal} aria-label="Send message" loading={sending} disabled={!canSend} />
        </div>
        <p id={hintId} className="flex justify-between gap-3 text-xs text-ink-muted">
          <span>
            {waiting ? 'Waiting for the response…' : (
              <>
                <kbd className="font-sans font-medium">Enter</kbd> to send ·{' '}
                <kbd className="font-sans font-medium">Shift + Enter</kbd> for a new line
              </>
            )}
          </span>
          {value.length > MESSAGE_MAX_LENGTH - 500 && (
            <span className="tabular-nums">
              {value.length}/{MESSAGE_MAX_LENGTH}
            </span>
          )}
        </p>
      </form>
    </div>
  )
}
