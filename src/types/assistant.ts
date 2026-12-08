import type { ID, ISODateString } from './common'

/**
 * What the student asked the assistant to do. `chat` = a free question;
 * the others come from the study tools and suggested prompts.
 */
export type AssistantAction = 'chat' | 'explain' | 'summarize' | 'quiz' | 'ask_material' | 'exam_prep'

/** How the answer should be written. */
export type ResponseStyle = 'simple' | 'detailed' | 'exam'

/**
 * The course (and optionally one of its materials) a question is about.
 * Only IDs are stored: the course and material records stay the single source.
 */
export interface ChatContext {
  courseId: ID
  /** Absent = the whole course. */
  materialId?: ID
}

/**
 * Who wrote an assistant reply: `demo` = the placeholder responder used until an AI provider
 * is connected; `ai` = a real model (through the future backend).
 */
export type AssistantReplySource = 'demo' | 'ai'

interface ChatMessageBase {
  id: ID
  /** Plain text. Blank lines separate paragraphs; lines starting with "- " are list items. */
  content: string
  createdAt: ISODateString
}

export interface UserChatMessage extends ChatMessageBase {
  role: 'user'
  action: AssistantAction
  style: ResponseStyle
  /** The context selected when the message was sent. Absent = a general question. */
  context?: ChatContext
}

export interface AssistantChatMessage extends ChatMessageBase {
  role: 'assistant'
  source: AssistantReplySource
}

export type ChatMessage = UserChatMessage | AssistantChatMessage

/** One chat thread with the assistant. */
export interface Conversation {
  id: ID
  /** Taken from the first message; the student can rename it. */
  title: string
  createdAt: ISODateString
  /** Time of the last message (or rename/context change). History is sorted by it. */
  updatedAt: ISODateString
  /** The context currently selected for this conversation. Absent = none. */
  context?: ChatContext
  messages: ChatMessage[]
}
