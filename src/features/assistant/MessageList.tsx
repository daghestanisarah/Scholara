import { useEffect, useRef } from 'react'
import { CircleAlert, LoaderCircle, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ChatMessage, Course, CourseMaterial, ID } from '@/types'
import { resolveContext } from './assistantOptions'
import { MessageBubble } from './MessageBubble'

interface MessageListProps {
  messages: ChatMessage[]
  courses: Course[]
  materials: CourseMaterial[]
  /** Waiting for the assistant's reply. */
  pending: boolean
  /** The last reply failed. */
  failed: boolean
  onRetry: () => void
  /** Changes when another conversation opens, so the list jumps to its end. */
  conversationId: ID
}

/** The conversation's messages, the "preparing a reply" indicator and reply errors. Keeps the newest message in view. */
export function MessageList({ messages, courses, materials, pending, failed, onRetry, conversationId }: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [messages.length, pending, failed, conversationId])

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-5">
      <h3 className="sr-only">Messages</h3>
      <ol className="space-y-5">
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            context={message.role === 'user' ? resolveContext(message.context, courses, materials) : undefined}
          />
        ))}
      </ol>

      {/* Announced to screen readers: the reply is being prepared / has arrived / failed */}
      <div aria-live="polite" className="mt-5 empty:hidden">
        {pending && (
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-primary-50 text-primary-600">
              <Sparkles aria-hidden="true" className="size-4" />
            </span>
            <span className="inline-flex items-center gap-2 rounded-card border border-line bg-canvas px-4 py-2.5 text-sm text-ink-muted">
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              Preparing a response…
            </span>
          </div>
        )}
        {failed && !pending && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-danger-soft bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            <span className="flex items-center gap-2">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              The assistant couldn’t respond. Your message was saved.
            </span>
            <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRetry}>
              Try again
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
