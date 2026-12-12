import { Info, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatTime } from '@/lib/dates'
import type { ChatMessage } from '@/types'
import { ACTION_LABEL, contextLabel, RESPONSE_STYLE_LABEL, type ResolvedContext } from './assistantOptions'

/**
 * Renders message text: blank lines separate paragraphs, lines starting with "- " become a list.
 * (Deliberately tiny: no Markdown library. A real AI reply can be converted to this shape in the service.)
 */
function MessageContent({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/)
  return (
    <div className="space-y-3">
      {blocks.map((block, blockIndex) => {
        const lines = block.split('\n')
        const intro = lines.filter((line) => !line.startsWith('- '))
        const items = lines.filter((line) => line.startsWith('- ')).map((line) => line.slice(2))
        return (
          <div key={blockIndex} className="space-y-1.5">
            {intro.length > 0 && <p className="whitespace-pre-wrap">{intro.join('\n')}</p>}
            {items.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 marker:text-ink-muted">
                {items.map((item, itemIndex) => (
                  <li key={itemIndex}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}

interface MessageBubbleProps {
  message: ChatMessage
  /** The course/material a student message was sent with. */
  context?: ResolvedContext
}

/** One chat message: the student's on the right in navy, the assistant's on the left. */
export function MessageBubble({ message, context }: MessageBubbleProps) {
  if (message.role === 'user') {
    const details = [
      message.action !== 'chat' ? ACTION_LABEL[message.action] : null,
      RESPONSE_STYLE_LABEL[message.style],
      context?.course ? contextLabel(context) : null,
    ].filter(Boolean)
    return (
      <li className="flex justify-end">
        {/* Up to 80% of the chat width, never wider than a comfortable reading line (D-036) */}
        <div className="flex max-w-4/5 min-w-0 flex-col items-end">
          <span className="sr-only">You said:</span>
          <div className="max-w-prose rounded-card rounded-br-md bg-primary-fill px-4 py-2.5 text-base break-words text-white">
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
          <p className="mt-1 max-w-prose text-right text-xs text-ink-muted">
            {details.join(' · ')} · {formatTime(message.createdAt)}
          </p>
        </div>
      </li>
    )
  }

  return (
    <li className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-primary-50 text-primary-600">
        <Sparkles aria-hidden="true" className="size-4" />
      </span>
      {/* Up to 80% of the chat width, never wider than a comfortable reading line (D-036) */}
      <div className="max-w-4/5 min-w-0">
        <span className="sr-only">Assistant replied:</span>
        <div className="max-w-prose rounded-card rounded-tl-md border border-line bg-canvas px-4 py-3 text-base break-words text-ink">
          <MessageContent content={message.content} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          {message.source === 'demo' && (
            <Badge>
              <Info aria-hidden="true" className="size-3" />
              Demo response
            </Badge>
          )}
          {formatTime(message.createdAt)}
        </p>
      </div>
    </li>
  )
}
