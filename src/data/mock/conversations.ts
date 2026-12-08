import type { Conversation } from '@/types'
import { hoursAgo } from './dateHelpers'

/**
 * AI Assistant conversations. One earlier conversation exists so the history isn't empty.
 * Its reply is a DEMO reply (no AI provider is connected): it says so and only quotes the
 * material's saved summary, exactly like `demoAssistant.ts` would.
 * New conversations are kept in memory until the page is reloaded.
 */
export const mockConversations: Conversation[] = [
  {
    id: 'conv-1',
    title: 'Heaps: sift-up vs sift-down',
    createdAt: hoursAgo(26),
    updatedAt: hoursAgo(26),
    context: { courseId: 'course-cs301', materialId: 'mat-cs301-w10-slides' },
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        action: 'explain',
        style: 'simple',
        context: { courseId: 'course-cs301', materialId: 'mat-cs301-w10-slides' },
        content: 'What is the difference between sift-up and sift-down in a heap?',
        createdAt: hoursAgo(26),
      },
      {
        id: 'msg-2',
        role: 'assistant',
        source: 'demo',
        createdAt: hoursAgo(26),
        content: [
          'Demo response: no AI provider is connected yet, so this is not a real answer to “What is the difference between sift-up and sift-down in a heap?”.',
          'Once an AI provider is connected, the assistant will explain the concept step by step from “Week 10: Heaps and Priority Queues” (CS301), in short, plain language.',
          'Introduces the binary heap as an array-backed complete binary tree and its use as a priority queue.',
          [
            'Saved summary of “Week 10: Heaps and Priority Queues”:',
            '- A min-heap keeps every parent less than or equal to its children.',
            '- Insert and extract-min run in O(log n) using sift-up and sift-down.',
            '- Building a heap from an array takes O(n), not O(n log n).',
            '- Heapsort sorts in place in O(n log n).',
          ].join('\n'),
        ].join('\n\n'),
      },
    ],
  },
]
