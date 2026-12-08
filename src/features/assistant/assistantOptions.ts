/**
 * AI Assistant: labels, study tools, suggested prompts and small pure helpers.
 * Nothing here talks to the services.
 */
import {
  CalendarCheck,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  ScrollText,
  type LucideIcon,
} from 'lucide-react'
import type { SegmentedOption } from '@/components/ui/SegmentedControl'
import type { AssistantAction, ChatContext, Conversation, Course, CourseMaterial, ResponseStyle } from '@/types'

/** The course and material a context points at (both resolved from the loaded records). */
export interface ResolvedContext {
  course?: Course
  material?: CourseMaterial
}

/** Turns stored IDs into records. A material that no longer exists (or belongs to another course) is ignored. */
export function resolveContext(
  context: ChatContext | undefined,
  courses: Course[],
  materials: CourseMaterial[],
): ResolvedContext {
  const course = context ? courses.find((item) => item.id === context.courseId) : undefined
  const material =
    course && context?.materialId
      ? materials.find((item) => item.id === context.materialId && item.courseId === course.id)
      : undefined
  return { course, material }
}

/** The IDs to store for a resolved context (undefined = no context). */
export function toChatContext({ course, material }: ResolvedContext): ChatContext | undefined {
  if (!course) return undefined
  return material ? { courseId: course.id, materialId: material.id } : { courseId: course.id }
}

/** "CS301 · Week 10: Heaps and Priority Queues", "CS301 · Whole course" or "No course selected". */
export function contextLabel({ course, material }: ResolvedContext): string {
  if (!course) return 'No course selected'
  return `${course.code} · ${material ? material.title : 'Whole course'}`
}

// ── Labels ────────────────────────────────────────────────────────────

export const ACTION_LABEL: Record<AssistantAction, string> = {
  chat: 'Question',
  explain: 'Explain',
  summarize: 'Summarize',
  quiz: 'Quiz me',
  ask_material: 'Ask about material',
  exam_prep: 'Exam prep',
}

export const RESPONSE_STYLE_LABEL: Record<ResponseStyle, string> = {
  simple: 'Simple',
  detailed: 'Detailed',
  exam: 'Exam-focused',
}

export const RESPONSE_STYLE_OPTIONS: SegmentedOption<ResponseStyle>[] = (['simple', 'detailed', 'exam'] as const).map(
  (value) => ({ value, label: RESPONSE_STYLE_LABEL[value] }),
)

// ── Study tools (Explain, Summarize, Quiz me, Ask about this material) ──

export type StudyToolAction = 'explain' | 'summarize' | 'quiz' | 'ask_material'

export interface StudyTool {
  action: StudyToolAction
  label: string
  icon: LucideIcon
  /** Disabled until a material is selected. */
  needsMaterial: boolean
}

export const STUDY_TOOLS: StudyTool[] = [
  { action: 'explain', label: 'Explain', icon: Lightbulb, needsMaterial: false },
  { action: 'summarize', label: 'Summarize', icon: ScrollText, needsMaterial: true },
  { action: 'quiz', label: 'Quiz me', icon: ListChecks, needsMaterial: false },
  { action: 'ask_material', label: 'Ask about this material', icon: MessageSquareText, needsMaterial: true },
]

/** What a study tool does: send a message right away, or wait for the student to type (with a hint). */
export type ToolOutcome = { kind: 'send'; prompt: string } | { kind: 'compose'; placeholder: string }

/**
 * Typed text is always used as the request. Without text, the tool builds a request from the
 * selected material (or course), or asks the student to type when it needs more information.
 */
export function toolOutcome(action: StudyToolAction, typed: string, { course, material }: ResolvedContext): ToolOutcome {
  const text = typed.trim()
  if (text) return { kind: 'send', prompt: text }
  switch (action) {
    case 'explain':
      return material
        ? { kind: 'send', prompt: `Explain the main ideas of “${material.title}”.` }
        : { kind: 'compose', placeholder: 'Type the concept you want explained…' }
    case 'summarize':
      return material
        ? { kind: 'send', prompt: `Summarize “${material.title}”.` }
        : { kind: 'compose', placeholder: 'Select a material to summarize, or describe the lecture…' }
    case 'quiz':
      if (material) return { kind: 'send', prompt: `Quiz me on “${material.title}”.` }
      if (course) return { kind: 'send', prompt: `Quiz me on ${course.code} ${course.title}.` }
      return { kind: 'compose', placeholder: 'Type a topic for practice questions…' }
    case 'ask_material':
      return {
        kind: 'compose',
        placeholder: material ? `Ask a question about “${material.title}”…` : 'Ask a question about this material…',
      }
  }
}

/** Placeholder of the message box when no tool is waiting for input. */
export function defaultPlaceholder({ course, material }: ResolvedContext): string {
  if (material) return `Ask about “${material.title}”…`
  if (course) return `Ask anything about ${course.code}…`
  return 'Ask a question about your studies…'
}

// ── Suggested prompts (welcome screen) ────────────────────────────────

export interface SuggestedPrompt {
  id: string
  label: string
  description: string
  icon: LucideIcon
  action: AssistantAction
  /** Starter text put in the message box (the student finishes or edits it, then sends). */
  text: (context: ResolvedContext) => string
}

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    id: 'explain',
    label: 'Explain a difficult concept',
    description: 'Step by step, in your words',
    icon: Lightbulb,
    action: 'explain',
    text: () => 'Explain this concept step by step: ',
  },
  {
    id: 'summarize',
    label: 'Summarize my lecture',
    description: 'The key points of a lecture',
    icon: ScrollText,
    action: 'summarize',
    text: ({ material }) => (material ? `Summarize “${material.title}”.` : 'Summarize my lecture on '),
  },
  {
    id: 'quiz',
    label: 'Create practice questions',
    description: 'Check what you remember',
    icon: ListChecks,
    action: 'quiz',
    text: ({ course, material }) =>
      material
        ? `Create practice questions on “${material.title}”.`
        : course
          ? `Create practice questions on ${course.code} ${course.title}.`
          : 'Create practice questions about ',
  },
  {
    id: 'exam',
    label: 'Help me prepare for an exam',
    description: 'A plan for what to revise',
    icon: CalendarCheck,
    action: 'exam_prep',
    text: ({ course }) => (course ? `Help me prepare for my ${course.code} exam.` : 'Help me prepare for my exam in '),
  },
]

// ── Conversations ─────────────────────────────────────────────────────

const AUTO_TITLE_MAX = 60

/** A new conversation's title: its first message, shortened. */
export function titleFromMessage(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > AUTO_TITLE_MAX ? `${clean.slice(0, AUTO_TITLE_MAX - 1).trimEnd()}…` : clean
}

/** Most recently active first. */
export function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** Longest message a student can send. */
export const MESSAGE_MAX_LENGTH = 4000
