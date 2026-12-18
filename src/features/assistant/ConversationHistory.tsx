import { Info, LoaderCircle, MessagesSquare, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { pluralize } from '@/lib/academics'
import { cn } from '@/lib/cn'
import { formatRelativeTime } from '@/lib/dates'
import type { Conversation, Course, ID } from '@/types'

interface ConversationHistoryProps {
  /** Already sorted, most recent first. */
  conversations: Conversation[]
  activeId: ID | null
  courseLookup: Map<ID, Course>
  pendingIds: ReadonlySet<ID>
  now: Date
  /** Saved to the account. If not, a note says they last until a reload. */
  saved: boolean
  onOpen: (id: ID) => void
  onDelete: (id: ID) => void
  className?: string
}

/** Side panel card: earlier conversations. Click to reopen; trash button deletes (after confirmation). */
export function ConversationHistory({
  conversations,
  activeId,
  courseLookup,
  pendingIds,
  now,
  saved,
  onOpen,
  onDelete,
  className,
}: ConversationHistoryProps) {
  return (
    <Card id="assistant-history" padding="none" className={cn('scroll-mt-20', className)}>
      <div className="px-5 pt-5">
        <CardHeader
          title="Conversations"
          description={conversations.length > 0 ? pluralize(conversations.length, 'conversation') : undefined}
        />
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="No conversations yet"
          description="Your conversations appear here after your first message."
        />
      ) : (
        <ul className="max-h-96 space-y-1 overflow-y-auto px-3 pb-3">
          {conversations.map((conversation) => {
            const active = conversation.id === activeId
            const course = conversation.context ? courseLookup.get(conversation.context.courseId) : undefined
            const meta = [
              course?.code,
              pluralize(conversation.messages.length, 'message'),
              formatRelativeTime(conversation.updatedAt, now),
            ].filter(Boolean)
            return (
              <li key={conversation.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpen(conversation.id)}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'min-w-0 flex-1 rounded-control px-2 py-2 text-left transition-colors duration-150',
                    active ? 'bg-primary-50' : 'hover:bg-canvas',
                  )}
                >
                  <span
                    className={cn(
                      'flex items-center gap-1.5 truncate text-sm font-medium',
                      active ? 'text-primary-700' : 'text-ink',
                    )}
                  >
                    {pendingIds.has(conversation.id) && (
                      <LoaderCircle aria-label="Waiting for a response" className="size-3.5 shrink-0 animate-spin" />
                    )}
                    <span className="truncate">{conversation.title}</span>
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{meta.join(' · ')}</span>
                </button>
                <Button
                  variant="danger-ghost"
                  size="sm"
                  icon={Trash2}
                  aria-label={`Delete “${conversation.title}”`}
                  onClick={() => onDelete(conversation.id)}
                />
              </li>
            )
          })}
        </ul>
      )}

      {!saved && (
        <p className="flex items-start gap-1.5 border-t border-line px-5 py-3 text-xs text-ink-muted">
          <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          Conversations are kept in this browser tab until you reload the page.
        </p>
      )}
    </Card>
  )
}
