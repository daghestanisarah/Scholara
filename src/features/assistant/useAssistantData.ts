import { useCallback, useEffect, useState } from 'react'
import { getAssistantStatus, requestAssistantReply, type AssistantRequest, type AssistantStatus } from '@/services/assistantService'
import { getCourseMaterials } from '@/services/courseMaterialService'
import { getCourses } from '@/services/courseService'
import {
  addMessage,
  createConversation,
  deleteConversation,
  getConversations,
  renameConversation,
  setConversationContext,
} from '@/services/conversationService'
import type { AssistantAction, ChatContext, ChatMessage, Conversation, Course, CourseMaterial, ID, ResponseStyle } from '@/types'
import { titleFromMessage } from './assistantOptions'

export interface AssistantData {
  courses: Course[]
  materials: CourseMaterial[]
  conversations: Conversation[]
  status: AssistantStatus
}

export interface SendInput {
  /** null = start a new conversation with this message. */
  conversationId: ID | null
  prompt: string
  action: AssistantAction
  style: ResponseStyle
  context?: ChatContext
}

/**
 * Loads the AI Assistant's data through the services and runs the chat:
 * saves the student's message, asks the assistant service for a reply and saves it too.
 * Replies are tracked per conversation, so switching conversations while one is waiting is safe.
 */
export function useAssistantData() {
  const [data, setData] = useState<AssistantData | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** Conversations waiting for a reply. */
  const [pendingIds, setPendingIds] = useState<ReadonlySet<ID>>(new Set())
  /** Conversations whose last reply failed, with the request to retry. */
  const [failedReplies, setFailedReplies] = useState<ReadonlyMap<ID, AssistantRequest>>(new Map())

  useEffect(() => {
    let active = true
    Promise.all([getCourses(), getCourseMaterials(), getConversations(), getAssistantStatus()])
      .then(([courses, materials, conversations, status]) => {
        if (active) setData({ courses, materials, conversations, status })
      })
      .catch(() => {
        if (active) setError('The AI Assistant could not be loaded. Please try again.')
      })
    return () => {
      active = false
    }
  }, [])

  const updateConversation = useCallback((id: ID, change: (conversation: Conversation) => Conversation) => {
    setData(
      (current) =>
        current && {
          ...current,
          conversations: current.conversations.map((conversation) =>
            conversation.id === id ? change(conversation) : conversation,
          ),
        },
    )
  }, [])

  const appendMessage = useCallback(
    (id: ID, message: ChatMessage) =>
      updateConversation(id, (conversation) => ({
        ...conversation,
        messages: [...conversation.messages, message],
        updatedAt: message.createdAt,
      })),
    [updateConversation],
  )

  const setPending = useCallback((id: ID, pending: boolean) => {
    setPendingIds((current) => {
      const next = new Set(current)
      if (pending) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])

  const setFailed = useCallback((id: ID, request: AssistantRequest | null) => {
    setFailedReplies((current) => {
      const next = new Map(current)
      if (request) next.set(id, request)
      else next.delete(id)
      return next
    })
  }, [])

  /** Asks for a reply in the background and saves it. A failure is kept so the student can retry. */
  const fetchReply = useCallback(
    async (id: ID, request: AssistantRequest) => {
      setFailed(id, null)
      setPending(id, true)
      try {
        const reply = await requestAssistantReply(request)
        appendMessage(id, await addMessage(id, { role: 'assistant', content: reply.content, source: reply.source }))
      } catch {
        setFailed(id, request)
      } finally {
        setPending(id, false)
      }
    },
    [appendMessage, setFailed, setPending],
  )

  /**
   * Saves the student's message (creating the conversation first if needed) and starts the reply.
   * Resolves with the conversation ID once the message is saved; throws if saving failed.
   */
  const send = useCallback(
    async ({ conversationId, prompt, action, style, context }: SendInput): Promise<ID> => {
      let id = conversationId
      let history: AssistantRequest['history'] = []
      if (id === null) {
        const created = await createConversation({ title: titleFromMessage(prompt), context })
        setData((current) => current && { ...current, conversations: [...current.conversations, created] })
        id = created.id
      } else {
        const existing = data?.conversations.find((conversation) => conversation.id === id)
        history = existing?.messages.map(({ role, content }) => ({ role, content })) ?? []
      }

      const saved = await addMessage(id, { role: 'user', content: prompt, action, style, ...(context ? { context } : {}) })
      appendMessage(id, saved)
      void fetchReply(id, { action, style, prompt, context, history })
      return id
    },
    [appendMessage, data, fetchReply],
  )

  const retryReply = useCallback(
    (id: ID) => {
      const request = failedReplies.get(id)
      if (request) void fetchReply(id, request)
    },
    [failedReplies, fetchReply],
  )

  /** Changes the conversation's context (shown at once; reverted if saving fails). */
  const changeContext = useCallback(
    async (id: ID, context: ChatContext | undefined) => {
      const previous = data?.conversations.find((conversation) => conversation.id === id)?.context
      const apply = (value: ChatContext | undefined) =>
        updateConversation(id, ({ context: _old, ...conversation }) => (value ? { ...conversation, context: value } : conversation))
      apply(context)
      try {
        await setConversationContext(id, context ?? null)
      } catch {
        apply(previous)
        throw new Error('The context could not be saved. Please try again.')
      }
    },
    [data, updateConversation],
  )

  const rename = useCallback(
    async (id: ID, title: string) => {
      const saved = await renameConversation(id, title)
      updateConversation(id, (conversation) => ({ ...conversation, title: saved.title }))
    },
    [updateConversation],
  )

  const remove = useCallback(async (id: ID) => {
    await deleteConversation(id)
    setData(
      (current) =>
        current && { ...current, conversations: current.conversations.filter((conversation) => conversation.id !== id) },
    )
  }, [])

  return { data, error, pendingIds, failedReplies, send, retryReply, changeContext, rename, remove }
}
