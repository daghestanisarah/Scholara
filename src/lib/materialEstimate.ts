/**
 * Study estimates for course materials (D-041, D-042): how long and how hard a material is for an
 * average student of the course's level. Pure functions, shared by Study Materials, Course Details,
 * the Study Planner, search and (later) the study-plan generator, so they always agree.
 *
 * Formula (the demo uses it now; the backend will use the same table, with an LLM rating difficulty):
 *   minutes    = length units × MINUTES_PER_UNIT[type] × (0.6 + 0.08 × difficulty), to 15 min, ≥ 15
 *   difficulty = BASE_DIFFICULTY[type] + LEVEL_STEP × (course level − 1)
 *                + HARD_TOPIC_BONUS (a hard topic in the title) − LIGHT_TOPIC_BONUS (a descriptive one),
 *                rounded and kept within 1–10
 *   complexity = Low 1–3 · Medium 4–6 · High 7–10
 */
import { formatNumber } from './numbers'
import type {
  Complexity,
  CourseMaterial,
  EstimateConfidence,
  MaterialAnalysis,
  MaterialType,
} from '@/types'

// ── Tables ────────────────────────────────────────────────────────────

/** Minutes for an average student to understand one slide or page of each type. */
export const MINUTES_PER_UNIT: Record<MaterialType, number> = {
  slides: 3,
  notes: 4,
  reading: 8,
  lab_sheet: 12,
  past_exam: 15,
}

/** What one unit is called for each type, for reasons ("about 3 min per slide"). */
const UNIT_NAME: Record<MaterialType, string> = {
  slides: 'slide',
  notes: 'page',
  reading: 'page',
  lab_sheet: 'page',
  past_exam: 'page',
}

/** Starting difficulty (1–10) per type, before the course level and topics. */
export const BASE_DIFFICULTY: Record<MaterialType, number> = {
  notes: 2,
  slides: 3,
  reading: 4,
  lab_sheet: 4,
  past_exam: 4,
}

/** Added per course level above the first (100 → 0, 200 → 0.5, 300 → 1, 400 and up → 1.5). */
export const LEVEL_STEP = 0.5
const MAX_LEVEL = 4

/** A topic that is genuinely hard for most students. One is enough; several don't add up. */
export const HARD_TOPIC_BONUS = 3
/** A descriptive or summary topic. */
export const LIGHT_TOPIC_BONUS = 1

/** Hard topics, matched in the title (case ignored). Kept short on purpose: "High" must stay rare. */
export const HARD_TOPICS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'proofs', pattern: /\bproofs?\b/i },
  { label: 'theorems', pattern: /\btheorems?\b/i },
  { label: 'induction', pattern: /\binduction\b/i },
  { label: 'recursion', pattern: /\brecursi(?:on|ve)\b/i },
  { label: 'dynamic programming', pattern: /\bdynamic programming\b/i },
  { label: 'NP-completeness', pattern: /\bNP[- ]?(?:complete|hard)/i },
  { label: 'eigenvalues', pattern: /\beigen/i },
  { label: 'normalization', pattern: /\bnormali[sz]ation\b|\bBCNF\b|\bnormal forms?\b/i },
  { label: 'concurrency', pattern: /\bconcurren(?:cy|t)\b|\bdeadlocks?\b/i },
  { label: 'integrals', pattern: /\bintegra(?:ls?|tion)\b/i },
  { label: 'differential equations', pattern: /\bdifferential equations?\b/i },
  { label: 'complexity analysis', pattern: /\bbig[- ]?o\b|\basymptotic\b/i },
]

/** Descriptive or summary topics, matched in the title. */
export const LIGHT_TOPICS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'an introduction', pattern: /\bintroduction\b|\bintro\b/i },
  { label: 'an overview', pattern: /\boverview\b/i },
  { label: 'a summary', pattern: /\bsummary\b|\bcheat ?sheet\b/i },
  { label: 'requirements', pattern: /\brequirements\b/i },
  { label: 'UML diagrams', pattern: /\bUML\b/i },
]

/** Links have no length to measure: assume one sitting of this many minutes (before difficulty). */
export const LINK_BASE_MINUTES = 30
/** Words of a note per page. */
export const WORDS_PER_PAGE = 250

// ── Difficulty ────────────────────────────────────────────────────────

/** "CS301" → 3, "MATH250" → 2, "ENG1010" → 1; null without a course number. */
export function courseLevel(courseCode: string | undefined): number | null {
  const digits = /(\d)\d*/.exec(courseCode ?? '')
  if (!digits) return null
  const level = Number(digits[1])
  return level >= 1 ? level : null
}

export function complexityFromDifficulty(difficulty: number): Complexity {
  if (difficulty <= 3) return 'low'
  if (difficulty <= 6) return 'medium'
  return 'high'
}

/** Middle of each complexity band, used when the student moves an estimate to another band. */
const BAND_MIDDLE: Record<Complexity, number> = { low: 2, medium: 5, high: 8 }

export interface DifficultyResult {
  difficulty: number
  level: number | null
  hardTopic?: string
  lightTopic?: string
}

export function rateDifficulty(input: { type: MaterialType; title: string; courseCode?: string }): DifficultyResult {
  const level = courseLevel(input.courseCode)
  const hardTopic = HARD_TOPICS.find((topic) => topic.pattern.test(input.title))?.label
  const lightTopic = hardTopic ? undefined : LIGHT_TOPICS.find((topic) => topic.pattern.test(input.title))?.label
  const raw =
    BASE_DIFFICULTY[input.type] +
    LEVEL_STEP * (Math.min(level ?? 1, MAX_LEVEL) - 1) +
    (hardTopic ? HARD_TOPIC_BONUS : 0) -
    (lightTopic ? LIGHT_TOPIC_BONUS : 0)
  return { difficulty: Math.min(10, Math.max(1, Math.round(raw))), level, hardTopic, lightTopic }
}

// ── The estimate ──────────────────────────────────────────────────────

/**
 * How the length was found. `counted` = read from the file (PDF pages, PowerPoint slides);
 * `document_info` = the page count Word saved in the file; `words` = a note's words;
 * `file_size` = guessed from the file size; `metadata` = known from an earlier estimate (or written by hand for the demo materials).
 */
export type LengthSource = 'counted' | 'document_info' | 'words' | 'file_size' | 'metadata'

export interface MaterialLength {
  unit: 'pages' | 'slides'
  count: number
  source: LengthSource
  /** For `words`. */
  words?: number
}

export interface EstimateInput {
  type: MaterialType
  title: string
  courseCode?: string
  /** null = no length to measure (a link). */
  length: MaterialLength | null
  chapters?: number
  sections?: number
  topics?: string[]
}

function roundTo15(minutes: number): number {
  return Math.max(15, Math.round(minutes / 15) * 15)
}

function lengthReason(length: MaterialLength | null): string {
  if (!length) return 'Length unknown for links: about one sitting'
  const units = `${length.count} ${length.count === 1 ? length.unit.slice(0, -1) : length.unit}`
  switch (length.source) {
    case 'counted':
      return `${units[0].toUpperCase()}${units.slice(1)}`
    case 'document_info':
      return `${units[0].toUpperCase()}${units.slice(1)} (as saved by Word)`
    case 'words':
      return `About ${units} (${length.words ?? 0} words)`
    case 'file_size':
      return `About ${units}, estimated from the file size`
    case 'metadata':
      return `About ${units}`
  }
}

/** The demo's confidence: the difficulty is rated from the title, so never `high` (D-042). */
function demoConfidence(length: MaterialLength | null): EstimateConfidence {
  return !length || length.source === 'file_size' ? 'low' : 'medium'
}

/** Builds a demo analysis with the formula above. */
export function estimateMaterial(input: EstimateInput, analyzedAt: string): MaterialAnalysis {
  const rating = rateDifficulty(input)
  const factor = 0.6 + 0.08 * rating.difficulty
  const baseMinutes = input.length ? input.length.count * MINUTES_PER_UNIT[input.type] : LINK_BASE_MINUTES
  const reasons = [lengthReason(input.length)]
  if (rating.hardTopic) reasons.push(`Covers ${rating.hardTopic}, which most students find hard`)
  else if (rating.lightTopic) reasons.push(`Mostly ${rating.lightTopic}`)
  if (rating.level) reasons.push(`Level ${rating.level}00 course`)
  if (input.length) reasons.push(`About ${MINUTES_PER_UNIT[input.type]} min per ${UNIT_NAME[input.type]} to understand`)
  return {
    ...(input.chapters !== undefined && { chapters: input.chapters }),
    ...(input.sections !== undefined && { sections: input.sections }),
    ...(input.length && { [input.length.unit]: input.length.count }),
    ...(input.topics && input.topics.length > 0 && { topics: input.topics.slice(0, 5) }),
    difficulty: rating.difficulty,
    complexity: complexityFromDifficulty(rating.difficulty),
    estimatedMinutes: roundTo15(baseMinutes * factor),
    reasons: reasons.slice(0, 4),
    confidence: demoConfidence(input.length),
    analyzedAt,
    demo: true,
  }
}

/** "Chapter 4 Reading: Vector Spaces" → 1 (one chapter named in the title), else undefined. */
export function chaptersFromTitle(title: string): number | undefined {
  return /\bchapter\s+\d+/i.test(title) ? 1 : undefined
}

// ── Effective values (the student's edit wins) ────────────────────────

export interface EffectiveEstimate {
  complexity: Complexity
  difficulty: number
  estimatedMinutes: number
  chapters?: number
  /** True when the student changed at least one value. */
  edited: boolean
  analysis: MaterialAnalysis
}

/** The values to use everywhere: the student's edit, else the analysis. Null = not estimated yet. */
export function effectiveEstimate(material: Pick<CourseMaterial, 'analysis' | 'estimateOverride'>): EffectiveEstimate | null {
  const { analysis, estimateOverride: override } = material
  if (!analysis) return null
  const complexity = override?.complexity ?? analysis.complexity
  const difficulty =
    complexityFromDifficulty(analysis.difficulty) === complexity ? analysis.difficulty : BAND_MIDDLE[complexity]
  const chapters = override?.chapters ?? analysis.chapters
  return {
    complexity,
    difficulty,
    estimatedMinutes: override?.estimatedMinutes ?? analysis.estimatedMinutes,
    ...(chapters !== undefined && { chapters }),
    edited:
      override !== undefined &&
      (override.complexity !== undefined || override.estimatedMinutes !== undefined || override.chapters !== undefined),
    analysis,
  }
}

/**
 * Time the Study Planner uses for a material (D-041): the student's own planner time if they set
 * one, else the material's effective estimate (so editing the estimate updates the planner).
 */
export function plannedMinutes(material: CourseMaterial): number | undefined {
  return material.studyPlan?.estimatedMinutes ?? effectiveEstimate(material)?.estimatedMinutes
}

/** Complexity the Study Planner shows: the planner's own value, else the effective estimate's. */
export function plannedComplexity(material: CourseMaterial): Complexity | undefined {
  return material.studyPlan?.complexity ?? effectiveEstimate(material)?.complexity
}

// ── Text ──────────────────────────────────────────────────────────────

/** Hours in half steps: 150 → 2.5; below an hour, minutes in 15-minute steps. */
function roundedEstimate(minutes: number): { hours: number } | { minutes: number } {
  if (minutes < 53) return { minutes: Math.max(15, Math.round(minutes / 15) * 15) }
  return { hours: Math.max(1, Math.round(minutes / 30) / 2) }
}

/**
 * An estimate as short text and as words for screen readers:
 * 150 → "~2.5 h" / "about 2 and a half hours"; 45 → "~45 min" / "about 45 minutes".
 */
export function formatEstimate(minutes: number): { short: string; spoken: string } {
  const rounded = roundedEstimate(minutes)
  if ('minutes' in rounded) return { short: `~${rounded.minutes} min`, spoken: `about ${rounded.minutes} minutes` }
  const whole = Math.floor(rounded.hours)
  const half = rounded.hours % 1 !== 0
  const spoken =
    whole === 0
      ? 'about half an hour'
      : half
        ? `about ${whole} and a half hours`
        : `about ${whole} ${whole === 1 ? 'hour' : 'hours'}`
  return { short: `~${formatNumber(rounded.hours)} h`, spoken }
}

/** 90 → "1.5 h", 75 → "1 h 15 min", 45 → "45 min", 120 → "2 h". */
export function formatSessionLength(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  if (minutes % 30 === 0) return `${minutes / 60} h`
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export interface SessionSplit {
  count: number
  /** Length of each session, in 15-minute steps. */
  sessionMinutes: number
  text: string
}

/**
 * How to split an estimate into sessions no longer than the student's longest session:
 * 180 min, 90 max → 2 sessions of 90 ("About 3 h: plan 2 sessions of 1.5 h").
 */
export function sessionSplit(minutes: number, maxSessionMinutes: number): SessionSplit {
  const total = Math.max(15, Math.round(minutes / 15) * 15)
  const max = Math.max(15, Math.floor(maxSessionMinutes / 15) * 15)
  const count = Math.ceil(total / max)
  const sessionMinutes = Math.min(max, Math.ceil(total / count / 15) * 15)
  const about = `About ${formatEstimate(total).short.slice(1)}`
  const text =
    count === 1
      ? `${about}: one session is enough`
      : `${about}: plan ${count} sessions of ${formatSessionLength(sessionMinutes)}`
  return { count, sessionMinutes, text }
}

// ── Course workload ───────────────────────────────────────────────────

export interface CourseWorkload {
  minutes: number
  highCount: number
  /** Materials without an estimate yet (not in the total). */
  unestimated: number
}

/** Sum of the effective estimates ("About 14 h of material · 3 high-complexity"). */
export function courseWorkload(materials: CourseMaterial[]): CourseWorkload {
  let minutes = 0
  let highCount = 0
  let unestimated = 0
  for (const material of materials) {
    const estimate = effectiveEstimate(material)
    if (!estimate) {
      unestimated += 1
      continue
    }
    minutes += estimate.estimatedMinutes
    if (estimate.complexity === 'high') highCount += 1
  }
  return { minutes, highCount, unestimated }
}

/** "About 14 h of material · 3 high-complexity" (null when nothing is estimated). */
export function workloadText(workload: CourseWorkload): string | null {
  if (workload.minutes === 0) return null
  const total =
    workload.minutes >= 60
      ? `About ${Math.round(workload.minutes / 60)} h of material`
      : `About ${formatEstimate(workload.minutes).short.slice(1)} of material`
  return workload.highCount > 0 ? `${total} · ${workload.highCount} high-complexity` : total
}
