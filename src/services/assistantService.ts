/**
 * AI Assistant service: the ONE place the chat gets its replies from.
 *
 * Today no AI provider is connected, so replies come from the transparent demo responder
 * (`demoAssistant.ts`) and are marked `source: 'demo'`. The UI shows a demo notice whenever
 * `getAssistantStatus()` says no provider is connected.
 *
 * Connecting a real model later = change the two functions below to call Scholara's own
 * backend, e.g. `POST /api/assistant/replies` with the request as JSON. The backend looks up
 * the course/material content, calls the AI provider with its secret API key and returns
 * `{ content, source: 'ai' }`. API keys must never be put in this frontend: everything in it
 * is downloaded by every visitor.
 */
import { mockCourseMaterials } from '@/data/mock/courseMaterials'
import { mockCourses } from '@/data/mock/courses'
import type { AssistantAction, AssistantReplySource, ChatContext, ResponseStyle } from '@/types'
import { buildDemoReply } from './demoAssistant'
import { mockResponse } from './mockApi'

/** Simulated "thinking" time of the demo responder, so the loading state is visible. */
const DEMO_REPLY_DELAY_MS = 900

export interface AssistantStatus {
  /** True once a real AI provider answers through the backend. */
  connected: boolean
  /** Shown in the interface, e.g. "Demo responses". */
  label: string
}

/** Whether a real AI provider is connected. Mock: never. */
export function getAssistantStatus(): Promise<AssistantStatus> {
  return mockResponse({ connected: false, label: 'Demo responses' })
}

export interface AssistantRequest {
  action: AssistantAction
  style: ResponseStyle
  /** What the student typed (or the tool's prompt). */
  prompt: string
  /** IDs only: the backend reads the course and material itself. */
  context?: ChatContext
  /** Earlier messages of the conversation, oldest first, so follow-up questions make sense. */
  history: { role: 'user' | 'assistant'; content: string }[]
}

export interface AssistantReply {
  content: string
  source: AssistantReplySource
}

/**
 * Asks the assistant for a reply.
 * Mock: builds a demo response that says it is a demo and quotes only real Scholara data.
 */
export function requestAssistantReply(request: AssistantRequest): Promise<AssistantReply> {
  const course = request.context ? mockCourses.find((item) => item.id === request.context?.courseId) : undefined
  const material = request.context?.materialId
    ? mockCourseMaterials.find((item) => item.id === request.context?.materialId && item.courseId === course?.id)
    : undefined
  const content = buildDemoReply({ action: request.action, style: request.style, prompt: request.prompt, course, material })
  return mockResponse({ content, source: 'demo' }, DEMO_REPLY_DELAY_MS)
}
