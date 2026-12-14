import { chaptersFromTitle, estimateMaterial, type MaterialLength } from '@/lib/materialEstimate'
import type { CourseMaterial } from '@/types'
import { mockCourses } from './courses'
import { daysFromNow, hoursAgo } from './dateHelpers'

/**
 * Lecture slides, notes, lab sheets and past exams.
 * Some already have a summary (hand-written mock text; AI-generated later),
 * others do not yet. `studyPlan` = the student added it to the Study Planner's
 * "To Schedule" list. All are files: links and notes are only created by the student.
 */
const materials: CourseMaterial[] = [
  // ── CS301 ─────────────────────────────────────────────────────────
  {
    id: 'mat-cs301-w9-notes',
    kind: 'file',
    courseId: 'course-cs301',
    title: 'Graph Algorithms Cheat Sheet',
    type: 'notes',
    fileName: 'graph-algorithms-cheatsheet.pdf',
    fileType: 'pdf',
    fileSizeKb: 420,
    week: 9,
    uploadedAt: daysFromNow(-15, '21:10'),
    source: 'upload',
    summary: {
      generatedAt: daysFromNow(-15, '21:12'),
      overview: 'Personal notes comparing BFS, DFS, Dijkstra and topological sort, with when to use each.',
      keyPoints: [
        'BFS finds shortest paths in unweighted graphs in O(V + E).',
        'DFS is the basis for cycle detection and topological sorting.',
        "Dijkstra's algorithm needs non-negative edge weights.",
      ],
    },
  },
  {
    id: 'mat-cs301-w10-slides',
    kind: 'file',
    courseId: 'course-cs301',
    title: 'Week 10: Heaps and Priority Queues',
    type: 'slides',
    fileName: 'CS301-W10-heaps.pptx',
    fileType: 'pptx',
    fileSizeKb: 3150,
    week: 10,
    uploadedAt: daysFromNow(-8, '09:00'),
    source: 'moodle',
    summary: {
      generatedAt: daysFromNow(-7, '18:05'),
      overview: 'Introduces the binary heap as an array-backed complete binary tree and its use as a priority queue.',
      keyPoints: [
        'A min-heap keeps every parent less than or equal to its children.',
        'Insert and extract-min run in O(log n) using sift-up and sift-down.',
        'Building a heap from an array takes O(n), not O(n log n).',
        'Heapsort sorts in place in O(n log n).',
      ],
    },
  },
  {
    id: 'mat-cs301-w11-slides',
    kind: 'file',
    courseId: 'course-cs301',
    title: 'Week 11: Dynamic Programming I',
    type: 'slides',
    fileName: 'CS301-W11-dynamic-programming.pptx',
    fileType: 'pptx',
    fileSizeKb: 2870,
    week: 11,
    uploadedAt: hoursAgo(20),
    source: 'moodle',
    studyPlan: { addedAt: hoursAgo(18) },
  },

  // ── CS315 ─────────────────────────────────────────────────────────
  {
    id: 'mat-cs315-w9-slides',
    kind: 'file',
    courseId: 'course-cs315',
    title: 'Week 9: Functional Dependencies',
    type: 'slides',
    fileName: 'CS315-W9-functional-dependencies.pdf',
    fileType: 'pdf',
    fileSizeKb: 1840,
    week: 9,
    uploadedAt: daysFromNow(-16, '08:00'),
    source: 'moodle',
    summary: {
      generatedAt: daysFromNow(-14, '19:30'),
      overview: 'Defines functional dependencies and how they are used to reason about keys and redundancy.',
      keyPoints: [
        'X → Y means equal X values always imply equal Y values.',
        "Armstrong's axioms (reflexivity, augmentation, transitivity) derive all implied FDs.",
        'Attribute closure is used to test whether a set of attributes is a superkey.',
      ],
    },
  },
  {
    id: 'mat-cs315-w10-slides',
    kind: 'file',
    courseId: 'course-cs315',
    title: 'Week 10: Normalization (1NF to BCNF)',
    type: 'slides',
    fileName: 'CS315-W10-normalization.pdf',
    fileType: 'pdf',
    fileSizeKb: 2210,
    week: 10,
    uploadedAt: daysFromNow(-9, '08:00'),
    source: 'moodle',
    studyPlan: { addedAt: daysFromNow(-3, '20:15') },
    summary: {
      generatedAt: daysFromNow(-6, '20:00'),
      overview: 'Walks through the normal forms and lossless decomposition to remove update anomalies.',
      keyPoints: [
        '1NF: atomic values only, no repeating groups.',
        '2NF: no partial dependency on part of a composite key.',
        '3NF: no transitive dependency of non-key attributes.',
        'BCNF: every determinant must be a superkey.',
      ],
    },
  },
  {
    id: 'mat-cs315-past-mid',
    kind: 'file',
    courseId: 'course-cs315',
    title: 'Practice Midterm with Solutions',
    type: 'past_exam',
    fileName: 'CS315-practice-midterm.pdf',
    fileType: 'pdf',
    fileSizeKb: 640,
    week: 10,
    uploadedAt: daysFromNow(-4, '12:00'),
    source: 'moodle',
    studyPlan: { estimatedMinutes: 120, priority: 'high', complexity: 'high', addedAt: daysFromNow(-4, '18:40') },
  },

  // ── CS340 ─────────────────────────────────────────────────────────
  {
    id: 'mat-cs340-w8-slides',
    kind: 'file',
    courseId: 'course-cs340',
    title: 'Week 8: Requirements Engineering',
    type: 'slides',
    fileName: 'CS340-W8-requirements.pdf',
    fileType: 'pdf',
    fileSizeKb: 2560,
    week: 8,
    uploadedAt: daysFromNow(-23, '12:00'),
    source: 'moodle',
  },
  {
    id: 'mat-cs340-w10-slides',
    kind: 'file',
    courseId: 'course-cs340',
    title: 'Week 10: UML Class and Sequence Diagrams',
    type: 'slides',
    fileName: 'CS340-W10-uml.pdf',
    fileType: 'pdf',
    fileSizeKb: 3380,
    week: 10,
    uploadedAt: daysFromNow(-8, '12:00'),
    source: 'moodle',
    studyPlan: { addedAt: daysFromNow(-2, '21:05') },
    summary: {
      generatedAt: daysFromNow(-4, '17:45'),
      overview: 'Covers the two most used UML diagrams for modeling structure and behavior.',
      keyPoints: [
        'Class diagrams show classes, attributes, operations and relationships.',
        'Association, aggregation, composition and inheritance have distinct notations.',
        'Sequence diagrams show object interactions over time using lifelines and messages.',
      ],
    },
  },

  // ── CS360 ─────────────────────────────────────────────────────────
  {
    id: 'mat-cs360-w10-slides',
    kind: 'file',
    courseId: 'course-cs360',
    title: 'Week 10: Routing Algorithms',
    type: 'slides',
    fileName: 'CS360-W10-routing.pdf',
    fileType: 'pdf',
    fileSizeKb: 2990,
    week: 10,
    uploadedAt: daysFromNow(-9, '10:00'),
    source: 'moodle',
    summary: {
      generatedAt: daysFromNow(-5, '21:00'),
      overview: 'Compares link-state and distance-vector routing and their real-world protocols.',
      keyPoints: [
        'Link-state routers know the full topology and run Dijkstra (e.g. OSPF).',
        'Distance-vector routers share tables with neighbors and use Bellman-Ford (e.g. RIP).',
        'Distance-vector can suffer from the count-to-infinity problem.',
      ],
    },
  },
  {
    id: 'mat-cs360-w11-lab',
    kind: 'file',
    courseId: 'course-cs360',
    title: 'Lab Sheet: Wireshark TCP Analysis',
    type: 'lab_sheet',
    fileName: 'CS360-lab-wireshark-tcp.docx',
    fileType: 'docx',
    fileSizeKb: 310,
    week: 11,
    uploadedAt: daysFromNow(-6, '10:00'),
    source: 'moodle',
    studyPlan: { priority: 'medium', addedAt: daysFromNow(-1, '19:30') },
  },

  // ── MATH250 ───────────────────────────────────────────────────────
  {
    id: 'mat-math250-w9-reading',
    kind: 'file',
    courseId: 'course-math250',
    title: 'Chapter 4 Reading: Vector Spaces',
    type: 'reading',
    fileName: 'MATH250-ch4-vector-spaces.pdf',
    fileType: 'pdf',
    fileSizeKb: 5120,
    week: 9,
    uploadedAt: daysFromNow(-17, '08:30'),
    source: 'moodle',
    studyPlan: { priority: 'low', addedAt: daysFromNow(-6, '17:00') },
  },
  {
    id: 'mat-math250-w10-slides',
    kind: 'file',
    courseId: 'course-math250',
    title: 'Week 10: Eigenvalues and Eigenvectors',
    type: 'slides',
    fileName: 'MATH250-W10-eigen.pdf',
    fileType: 'pdf',
    fileSizeKb: 1760,
    week: 10,
    uploadedAt: daysFromNow(-8, '08:30'),
    source: 'moodle',
    summary: {
      generatedAt: daysFromNow(-3, '19:15'),
      overview: 'Defines eigenvalues/eigenvectors and shows how to find them and diagonalize a matrix.',
      keyPoints: [
        'Av = λv for a non-zero vector v; λ is an eigenvalue of A.',
        'Eigenvalues are roots of the characteristic polynomial det(A − λI) = 0.',
        'A is diagonalizable if it has n linearly independent eigenvectors: A = PDP⁻¹.',
      ],
    },
  },
]

/**
 * Length and structure of the mock materials (they have no real file), as the backend would find
 * them. Their analysis is built with the same demo formula as uploads (D-042), so the numbers
 * agree with `lib/materialEstimate`. A PDF of slides counts pages (one slide per page).
 */
const MOCK_STRUCTURE: Record<string, { length: Omit<MaterialLength, 'source'>; sections?: number; topics?: string[] }> = {
  'mat-cs301-w9-notes': { length: { unit: 'pages', count: 4 }, topics: ['BFS', 'DFS', "Dijkstra's algorithm", 'Topological sort'] },
  'mat-cs301-w10-slides': { length: { unit: 'slides', count: 42 }, sections: 4, topics: ['Binary heaps', 'Sift-up and sift-down', 'Heapsort', 'Priority queues'] },
  'mat-cs301-w11-slides': { length: { unit: 'slides', count: 48 }, sections: 5, topics: ['Memoization', 'Tabulation', 'Knapsack', 'Longest common subsequence'] },
  'mat-cs315-w9-slides': { length: { unit: 'pages', count: 34 }, sections: 3, topics: ['Functional dependencies', 'Armstrong’s axioms', 'Closures'] },
  'mat-cs315-w10-slides': { length: { unit: 'pages', count: 40 }, sections: 4, topics: ['1NF', '2NF and 3NF', 'BCNF', 'Decomposition'] },
  'mat-cs315-past-mid': { length: { unit: 'pages', count: 8 }, sections: 5, topics: ['ER diagrams', 'Relational algebra', 'SQL queries'] },
  'mat-cs340-w8-slides': { length: { unit: 'pages', count: 30 }, sections: 3, topics: ['Elicitation', 'User stories', 'Use cases'] },
  'mat-cs340-w10-slides': { length: { unit: 'pages', count: 38 }, sections: 2, topics: ['Class diagrams', 'Sequence diagrams'] },
  'mat-cs360-w10-slides': { length: { unit: 'pages', count: 36 }, sections: 4, topics: ['Link state', 'Distance vector', 'Bellman-Ford', 'OSPF and RIP'] },
  'mat-cs360-w11-lab': { length: { unit: 'pages', count: 6 }, sections: 4, topics: ['TCP handshake', 'Wireshark filters', 'Retransmissions'] },
  'mat-math250-w9-reading': { length: { unit: 'pages', count: 28 }, sections: 6, topics: ['Subspaces', 'Span', 'Linear independence', 'Basis and dimension'] },
  'mat-math250-w10-slides': { length: { unit: 'pages', count: 30 }, sections: 3, topics: ['Characteristic polynomial', 'Eigenspaces', 'Diagonalization'] },
}

/** The mock materials, already estimated (D-042). Moodle sync would trigger the backend estimate. */
export const mockCourseMaterials: CourseMaterial[] = materials.map((material) => {
  const structure = MOCK_STRUCTURE[material.id]
  if (!structure) return material
  const course = mockCourses.find((item) => item.id === material.courseId)
  return {
    ...material,
    analysis: estimateMaterial(
      {
        type: material.type,
        title: material.title,
        courseCode: course?.code,
        length: { ...structure.length, source: 'metadata' },
        chapters: chaptersFromTitle(material.title),
        sections: structure.sections,
        topics: structure.topics,
      },
      material.uploadedAt,
    ),
  }
})
