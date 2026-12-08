import { Sparkles } from 'lucide-react'
import { SUGGESTED_PROMPTS, type ResolvedContext, type SuggestedPrompt } from './assistantOptions'

interface ChatWelcomeProps {
  firstName?: string
  context: ResolvedContext
  onPick: (prompt: SuggestedPrompt) => void
}

/** Empty state of a new conversation: introduces the assistant and offers starter prompts. */
export function ChatWelcome({ firstName, context, onPick }: ChatWelcomeProps) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-xl flex-col items-center text-center">
        <span className="flex size-12 items-center justify-center rounded-card bg-primary-50 text-primary-600">
          <Sparkles aria-hidden="true" className="size-6" />
        </span>
        <h3 className="mt-4 text-h2 text-ink">
          {firstName ? `Hi ${firstName}, welcome to Scholara’s AI Assistant` : 'Welcome to Scholara’s AI Assistant'}
        </h3>
        <p className="mt-2 text-ink-muted">
          Ask questions about your courses, get difficult concepts explained, summarize lectures and practice with quiz
          questions. Choose a course and one of its materials under <span className="font-medium text-ink">Context</span>{' '}
          so the assistant knows what you are studying.
        </p>

        <p className="mt-6 mb-3 text-xs font-medium text-ink-muted">Try one of these</p>
        <ul className="grid w-full gap-2 sm:grid-cols-2">
          {SUGGESTED_PROMPTS.map((prompt) => {
            const Icon = prompt.icon
            return (
              <li key={prompt.id}>
                <button
                  type="button"
                  onClick={() => onPick(prompt)}
                  className="group flex h-full w-full items-start gap-3 rounded-control border border-line bg-surface p-3 text-left transition-colors duration-150 hover:border-primary-200 hover:bg-canvas"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-primary-50 text-primary-600">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink group-hover:text-primary-700">{prompt.label}</span>
                    <span className="block text-xs text-ink-muted">{prompt.description}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {context.course && (
          <p className="mt-3 text-xs text-ink-muted">
            Prompts use your context: {context.course.code}
            {context.material ? ` · ${context.material.title}` : ''}
          </p>
        )}
      </div>
    </div>
  )
}
