/**
 * Demo responder: stands in for a real AI model until one is connected (see assistantService.ts).
 *
 * It never pretends to answer. Every reply says it is a demo, describes what a connected
 * assistant would do with the request, and only quotes information that really exists in
 * Scholara: the course description and the material's saved summary. Nothing is invented.
 */
import type { AssistantAction, Course, CourseMaterial, ResponseStyle } from '@/types'

export interface DemoReplyInput {
  action: AssistantAction
  style: ResponseStyle
  prompt: string
  course?: Course
  material?: CourseMaterial
}

const ACTION_DESCRIPTION: Record<AssistantAction, string> = {
  chat: 'answer your question',
  explain: 'explain the concept step by step',
  summarize: 'summarize the material',
  quiz: 'write practice questions with model answers',
  ask_material: 'answer your question using this material',
  exam_prep: 'build an exam preparation plan',
}

const STYLE_DESCRIPTION: Record<ResponseStyle, string> = {
  simple: 'in short, plain language',
  detailed: 'in detail, with worked examples',
  exam: 'focused on what is likely to be examined: key definitions, common mistakes and typical questions',
}

/** Shortens the student's text for quoting: "Explain how a heap…" */
function quote(text: string, max = 80): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

function contextPhrase(course?: Course, material?: CourseMaterial): string {
  if (material && course) return ` from “${material.title}” (${course.code})`
  if (course) return ` for ${course.code} ${course.title}`
  return ''
}

/** Builds the transparent demo reply. Paragraphs are separated by blank lines, list items start with "- ". */
export function buildDemoReply({ action, style, prompt, course, material }: DemoReplyInput): string {
  const parts: string[] = [
    `Demo response: no AI provider is connected yet, so this is not a real answer to “${quote(prompt)}”.`,
    `Once an AI provider is connected, the assistant will ${ACTION_DESCRIPTION[action]}${contextPhrase(course, material)}, ${STYLE_DESCRIPTION[style]}.`,
  ]

  if (material) {
    if (material.summary) {
      const listTitle =
        action === 'quiz' || action === 'exam_prep'
          ? 'Key points the questions would cover (from the saved summary):'
          : `Saved summary of “${material.title}”:`
      parts.push(material.summary.overview, [listTitle, ...material.summary.keyPoints.map((point) => `- ${point}`)].join('\n'))
    } else {
      parts.push(`“${material.title}” has no summary yet. A connected assistant would read the material itself to answer.`)
    }
  } else if (course) {
    parts.push(`Course description (${course.code}): ${course.description}`)
    parts.push('Tip: select one of the course’s materials to ask about a specific lecture or document.')
  } else {
    parts.push('Tip: select a course and a material in the Context panel to ask about your own lectures.')
  }

  return parts.join('\n\n')
}
