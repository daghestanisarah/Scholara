/**
 * AI Assistant conversation history.
 * Mock: changes the in-memory data, so conversations last until the page is reloaded.
 * Later: the backend stores conversations per student (GET/POST/PATCH/DELETE requests).
 */
import { mockConversations } from '@/data/mock/conversations'
import type { AssistantChatMessage, ChatContext, Conversation, ID, UserChatMessage } from '@/types'
import { mockResponse, nextMockId } from './mockApi'

/** Longest title a conversation can have. */
export const CONVERSATION_TITLE_MAX = 80

/** All conversations, most recently active first. */
export function getConversations(): Promise<Conversation[]> {
  return mockResponse([...mockConversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
}

export interface NewConversationInput {
  title: string
  context?: ChatContext
}

/** Starts an empty conversation. */
export function createConversation(input: NewConversationInput): Promise<Conversation> {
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
}

function findConversation(id: ID): Conversation | Error {
  return mockConversations.find((item) => item.id === id) ?? new Error(`Conversation ${id} not found`)
}

/** What a caller provides for a new message; the service adds the ID and time. */
export type NewChatMessage =
  | Omit<UserChatMessage, 'id' | 'createdAt'>
  | Omit<AssistantChatMessage, 'id' | 'createdAt'>

/** Adds a message to the end of a conversation and returns the saved message. */
export function addMessage(conversationId: ID, input: NewChatMessage): Promise<UserChatMessage | AssistantChatMessage> {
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
}

/** Renames a conversation (the caller validates; the title is trimmed and capped here too). */
export function renameConversation(id: ID, title: string): Promise<Conversation> {
  const conversation = findConversation(id)
  if (conversation instanceof Error) return Promise.reject(conversation)
  const clean = title.trim().slice(0, CONVERSATION_TITLE_MAX)
  if (!clean) return Promise.reject(new Error('A conversation needs a title'))
  conversation.title = clean
  return mockResponse(conversation)
}

/** Sets (or clears, with `null`) the course/material the conversation is about. */
export function setConversationContext(id: ID, context: ChatContext | null): Promise<Conversation> {
  const conversation = findConversation(id)
  if (conversation instanceof Error) return Promise.reject(conversation)
  if (context) conversation.context = context
  else delete conversation.context
  return mockResponse(conversation)
}

/** Deletes a conversation and all its messages. */
export function deleteConversation(id: ID): Promise<void> {
  const conversation = findConversation(id)
  if (conversation instanceof Error) return Promise.reject(conversation)
  mockConversations.splice(mockConversations.indexOf(conversation), 1)
  return mockResponse(undefined)
}
