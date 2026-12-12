import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CircleAlert, Info, Pencil, SquarePen, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Toast } from '@/components/ui/Toast'
import {
  contextLabel,
  defaultPlaceholder,
  RESPONSE_STYLE_OPTIONS,
  resolveContext,
  sortConversations,
  toChatContext,
  toolOutcome,
  type ResolvedContext,
  type StudyToolAction,
  type SuggestedPrompt,
} from '@/features/assistant/assistantOptions'
import { assistantLayout } from '@/features/assistant/assistantLayout'
import { AssistantSkeleton } from '@/features/assistant/AssistantSkeleton'
import { ChatComposer } from '@/features/assistant/ChatComposer'
import { ChatWelcome } from '@/features/assistant/ChatWelcome'
import { ContextPanel } from '@/features/assistant/ContextPanel'
import { ConversationHistory } from '@/features/assistant/ConversationHistory'
import { MessageList } from '@/features/assistant/MessageList'
import { RenameConversationModal } from '@/features/assistant/RenameConversationModal'
import { useAssistantData } from '@/features/assistant/useAssistantData'
import { useCurrentStudent } from '@/hooks/useCurrentStudent'
import { useNow } from '@/hooks/useNow'
import { useToast } from '@/hooks/useToast'
import { displayFirstName } from '@/lib/student'
import { NAV } from '@/routes/navigation'
import { ASSISTANT_CONVERSATION_PARAM } from '@/routes/paths'
import type { AssistantAction, ChatContext, ID, ResponseStyle } from '@/types'

type Dialog = { name: 'rename'; id: ID } | { name: 'delete'; id: ID }

/**
 * AI Assistant: chat with course and material context, study tools, response styles and
 * conversation history. Replies come from `assistantService` (demo responses until an AI
 * provider is connected through the backend).
 */
export default function AiAssistantPage() {
  const { data, error, pendingIds, failedReplies, send, retryReply, changeContext, rename, remove } = useAssistantData()
  const student = useCurrentStudent()
  const now = useNow()

  const { toast, showToast, dismissToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  /**
   * The open conversation lives in the URL (`?conversation=`, D-035), so it can be linked to and
   * survives a reload. null = a new conversation that hasn't been saved yet (no messages).
   * Changes replace the history entry: switching conversations doesn't fill the Back button.
   */
  const activeId: ID | null = searchParams.get(ASSISTANT_CONVERSATION_PARAM)
  const setActiveId = (id: ID | null) => {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)
        if (id) params.set(ASSISTANT_CONVERSATION_PARAM, id)
        else params.delete(ASSISTANT_CONVERSATION_PARAM)
        return params
      },
      { replace: true },
    )
  }
  /** Context of the new (unsaved) conversation. Saved conversations keep their own. */
  const [draftContext, setDraftContext] = useState<ChatContext | undefined>()
  const [style, setStyle] = useState<ResponseStyle>('simple')
  const [text, setText] = useState('')
  const [mode, setMode] = useState<AssistantAction>('chat')
  const [modePlaceholder, setModePlaceholder] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [dialogKey, setDialogKey] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const conversations = useMemo(() => sortConversations(data?.conversations ?? []), [data])
  const courseLookup = useMemo(() => new Map(data?.courses.map((course) => [course.id, course])), [data])

  const active = activeId ? data?.conversations.find((conversation) => conversation.id === activeId) : undefined
  const context: ResolvedContext = data
    ? resolveContext(active ? active.context : draftContext, data.courses, data.materials)
    : {}
  const waiting = active ? pendingIds.has(active.id) : false

  // A link to a conversation that no longer exists: say so and show the welcome screen
  const linkIsUnknown = Boolean(data && activeId && !active)
  useEffect(() => {
    if (!linkIsUnknown) return
    showToast({ tone: 'warning', message: 'This conversation is no longer available.', autoHide: true })
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)
        params.delete(ASSISTANT_CONVERSATION_PARAM)
        return params
      },
      { replace: true },
    )
  }, [linkIsUnknown, setSearchParams, showToast])

  const header = (
    <PageHeader
      title={NAV.assistant.label}
      compact
      description="Ask questions, get explanations and practice with your own course material."
      actions={
        <Button
          icon={SquarePen}
          disabled={!data}
          onClick={() => {
            setDraftContext(toChatContext(context))
            setActiveId(null)
            resetComposer(false)
            focusComposer()
          }}
        >
          New conversation
        </Button>
      }
    />
  )

  function focusComposer(cursorAtEnd = false) {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) return
      textarea.focus()
      if (cursorAtEnd) textarea.setSelectionRange(textarea.value.length, textarea.value.length)
    })
  }

  function resetComposer(clearText: boolean) {
    if (clearText) setText('')
    setMode('chat')
    setModePlaceholder(null)
    setChatError(null)
  }

  if (error) {
    return (
      <>
        {header}
        <Card>
          <EmptyState icon={CircleAlert} title="Something went wrong" description={error} />
        </Card>
      </>
    )
  }

  if (!data) {
    return (
      <>
        {header}
        <AssistantSkeleton />
      </>
    )
  }

  const sendMessage = async (prompt: string, action: AssistantAction) => {
    if (sending || waiting || !prompt.trim()) return
    setSending(true)
    setChatError(null)
    try {
      const id = await send({ conversationId: active?.id ?? null, prompt: prompt.trim(), action, style, context: toChatContext(context) })
      setActiveId(id)
      resetComposer(true)
    } catch {
      setChatError('Your message could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  const handleTool = (action: StudyToolAction) => {
    const outcome = toolOutcome(action, text, context)
    if (outcome.kind === 'send') {
      void sendMessage(outcome.prompt, action)
    } else {
      setMode(action)
      setModePlaceholder(outcome.placeholder)
      focusComposer()
    }
  }

  const handleSuggestedPrompt = (prompt: SuggestedPrompt) => {
    setText(prompt.text(context))
    setMode(prompt.action)
    setModePlaceholder(null)
    focusComposer(true)
  }

  const handleContextChange = async (next: ResolvedContext) => {
    const stored = toChatContext(next)
    if (!active) {
      setDraftContext(stored)
      return
    }
    try {
      setChatError(null)
      await changeContext(active.id, stored)
    } catch (caught) {
      setChatError(caught instanceof Error ? caught.message : 'The context could not be saved.')
    }
  }

  const openDialog = (next: Dialog) => {
    setDialogKey((key) => key + 1)
    setDialog(next)
  }

  const dialogConversation = dialog ? data.conversations.find((conversation) => conversation.id === dialog.id) : undefined

  return (
    <>
      {header}

      <div className={assistantLayout.grid}>
        <Card padding="none" className={assistantLayout.chat}>
          {/* Conversation header */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-h3 text-ink">{active ? active.title : 'New conversation'}</h2>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                <span className="truncate">{contextLabel(context)}</span>
                <a href="#assistant-context" className="font-medium text-primary-600 hover:text-primary-700 xl:hidden">
                  Change context
                </a>
                <a href="#assistant-history" className="font-medium text-primary-600 hover:text-primary-700 xl:hidden">
                  History ({conversations.length})
                </a>
              </p>
            </div>
            {/* Phones: rename/delete stay next to the title and the style picker gets its own row */}
            <div className="order-last flex w-full items-center gap-2 sm:order-none sm:w-auto">
              <span aria-hidden="true" className="text-xs font-medium text-ink-muted">
                Style
              </span>
              <SegmentedControl
                label="Response style"
                options={RESPONSE_STYLE_OPTIONS}
                value={style}
                onChange={setStyle}
                className="flex-1 sm:flex-none"
              />
            </div>
            {active && (
              <div className="flex shrink-0 gap-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Pencil}
                  aria-label="Rename conversation"
                  onClick={() => openDialog({ name: 'rename', id: active.id })}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  aria-label="Delete conversation"
                  onClick={() => openDialog({ name: 'delete', id: active.id })}
                />
              </div>
            )}
          </div>

          {!data.status.connected && (
            <p className="flex items-start gap-2 border-b border-line bg-primary-50 px-4 py-2 text-xs text-primary-700 sm:px-5">
              <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
              <span>
                <span className="font-medium">Demo mode.</span> No AI provider is connected yet, so replies are demo
                responses: they explain what the assistant will do and quote only your saved course data. They are not real
                AI answers.
              </span>
            </p>
          )}

          {active && active.messages.length > 0 ? (
            <MessageList
              conversationId={active.id}
              messages={active.messages}
              courses={data.courses}
              materials={data.materials}
              pending={waiting}
              failed={failedReplies.has(active.id)}
              onRetry={() => retryReply(active.id)}
            />
          ) : (
            <ChatWelcome firstName={student ? displayFirstName(student) : undefined} context={context} onPick={handleSuggestedPrompt} />
          )}

          <ChatComposer
            textareaRef={textareaRef}
            value={text}
            onChange={setText}
            mode={mode}
            onClearMode={() => resetComposer(false)}
            placeholder={modePlaceholder ?? defaultPlaceholder(context)}
            hasMaterial={context.material !== undefined}
            onTool={handleTool}
            onSend={() => void sendMessage(text, mode)}
            sending={sending}
            waiting={waiting}
            error={chatError}
          />
        </Card>

        <aside aria-label="Context and conversations" className={assistantLayout.aside}>
          <ContextPanel courses={data.courses} materials={data.materials} context={context} onChange={handleContextChange} />
          <ConversationHistory
            conversations={conversations}
            activeId={active?.id ?? null}
            courseLookup={courseLookup}
            pendingIds={pendingIds}
            now={now}
            onOpen={(id) => {
              setActiveId(id)
              resetComposer(false)
            }}
            onDelete={(id) => openDialog({ name: 'delete', id })}
          />
        </aside>
      </div>

      <RenameConversationModal
        key={`rename-${dialogKey}`}
        conversation={dialog?.name === 'rename' ? dialogConversation : undefined}
        onClose={() => setDialog(null)}
        onSubmit={async (title) => {
          if (!dialogConversation) return
          await rename(dialogConversation.id, title)
          setDialog(null)
        }}
      />

      <ConfirmModal
        open={dialog?.name === 'delete' && dialogConversation !== undefined}
        title="Delete this conversation?"
        confirmLabel="Delete"
        confirmVariant="danger"
        onCancel={() => setDialog(null)}
        onConfirm={async () => {
          if (!dialogConversation) return
          // Leave the conversation first, so the URL never points at a deleted one
          // (that would show "no longer available")
          if (dialogConversation.id === activeId) {
            setActiveId(null)
            resetComposer(false)
          }
          try {
            await remove(dialogConversation.id)
          } catch {
            setChatError('The conversation could not be deleted. Please try again.')
          }
          setDialog(null)
        }}
      >
        <p>
          “{dialogConversation?.title}” and its{' '}
          {dialogConversation?.messages.length === 1 ? 'message' : `${dialogConversation?.messages.length} messages`} will be
          removed.
        </p>
        <p>This can’t be undone.</p>
      </ConfirmModal>

      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
