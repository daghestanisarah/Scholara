/** AI Assistant conversation history. */
import { mockConversations } from '@/data/mock/conversations'
import { CONVERSATION_TITLE_MAX } from '@/lib/conversations'
import type { AssistantChatMessage, ChatContext, Conversation, ID, UserChatMessage } from '@/types'
import { announceWrites } from './dataChanges'
import { IS_SUPABASE } from './dataSource'
import { mockResponse, nextMockId } from './mockApi'
import { supabaseConversationService } from './supabase/conversationService'

export interface NewConversationInput {
  title: string
  context?: ChatContext
}

/** What a caller provides for a new message; the service adds the ID and time. */
export type NewChatMessage =
  | Omit<UserChatMessage, 'id' | 'createdAt'>
  | Omit<AssistantChatMessage, 'id' | 'createdAt'>

/** The conversation functions; each data source implements all of them (D-053, part 6: D-062). */
export interface ConversationService {
  /** All conversations, most recently active first. */
  getConversations(): Promise<Conversation[]>
  /** Starts an empty conversation. */
  createConversation(input: NewConversationInput): Promise<Conversation>
  /** Adds a message to the end of a conversation and returns the saved message. */
  addMessage(conversationId: ID, input: NewChatMessage): Promise<UserChatMessage | AssistantChatMessage>
  /** Renames a conversation (the caller validates; the title is trimmed and capped here too). */
  renameConversation(id: ID, title: string): Promise<Conversation>
  /** Sets (or clears, with `null`) the course/material the conversation is about. */
  setConversationContext(id: ID, context: ChatContext | null): Promise<Conversation>
  /** Deletes a conversation and all its messages. */
  deleteConversation(id: ID): Promise<void>
}

function findConversation(id: ID): Conversation | Error {
  return mockConversations.find((item) => item.id === id) ?? new Error(`Conversation ${id} not found`)
}

/** Mock: changes the in-memory data, so conversations last until the page is reloaded. */
const mockConversationService: ConversationService = {
  getConversations() {
    return mockResponse([...mockConversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
  },

  createConversation(input) {
    const now = new Date().toISOString()
    const conversation: Conversation = {
      id: nextMockId(
        'conv',
        mockConversations.map((item) => item.id),
      ),
      title: input.title.slice(0, CONVERSATION_TITLE_MAX),
      createdAt: now,
      updatedAt: now,
      messages: [],
    }
    if (input.context) conversation.context = input.context
    mockConversations.push(conversation)
    return mockResponse(conversation)
  },

  addMessage(conversationId, input) {
    const conversation = findConversation(conversationId)
    if (conversation instanceof Error) return Promise.reject(conversation)
    const message = {
      ...input,
      id: nextMockId(
        'msg',
        mockConversations.flatMap((item) => item.messages.map((saved) => saved.id)),
      ),
      createdAt: new Date().toISOString(),
    }
    conversation.messages.push(message)
    conversation.updatedAt = message.createdAt
    return mockResponse(message)
  },

  renameConversation(id, title) {
    const conversation = findConversation(id)
    if (conversation instanceof Error) return Promise.reject(conversation)
    const clean = title.trim().slice(0, CONVERSATION_TITLE_MAX)
    if (!clean) return Promise.reject(new Error('A conversation needs a title'))
    conversation.title = clean
    return mockResponse(conversation)
  },

  setConversationContext(id, context) {
    const conversation = findConversation(id)
    if (conversation instanceof Error) return Promise.reject(conversation)
    if (context) conversation.context = context
    else delete conversation.context
    return mockResponse(conversation)
  },

  deleteConversation(id) {
    const conversation = findConversation(id)
    if (conversation instanceof Error) return Promise.reject(conversation)
    mockConversations.splice(mockConversations.indexOf(conversation), 1)
    return mockResponse(undefined)
  },
}

export const {
  getConversations,
  createConversation,
  addMessage,
  renameConversation,
  setConversationContext,
  deleteConversation,
}: ConversationService = announceWrites(IS_SUPABASE ? supabaseConversationService : mockConversationService, [
  'createConversation',
  'addMessage',
  'renameConversation',
  'setConversationContext',
  'deleteConversation',
])
