import type { Course } from '@/types'

/** The 5 courses the mock student is enrolled in this semester (instructors are fictional). */
export const mockCourses: Course[] = [
  {
    id: 'course-cs301',
    code: 'CS301',
    title: 'Data Structures and Algorithms',
    description:
      'Design and analysis of fundamental data structures (heaps, trees, graphs, hash tables) and algorithmic techniques including greedy methods, divide and conquer, and dynamic programming.',
    instructor: 'Dr. Omar Khalil',
    credits: 3,
    color: 'indigo',
    meetings: [
      { day: 'monday', startTime: '10:00', endTime: '11:30', location: 'Engineering Hall 210', type: 'lecture' },
      { day: 'wednesday', startTime: '10:00', endTime: '11:30', location: 'Engineering Hall 210', type: 'lecture' },
      { day: 'thursday', startTime: '14:00', endTime: '16:00', location: 'Computer Lab C3', type: 'lab' },
    ],
    moodleCourseId: 'mdl-48211',
  },
  {
    id: 'course-cs315',
    code: 'CS315',
    title: 'Database Systems',
    description:
      'Relational data modeling, ER diagrams, SQL, normalization, indexing, and transaction management, with hands-on work in PostgreSQL.',
    instructor: 'Dr. Rana Saleh',
    credits: 3,
    color: 'emerald',
    meetings: [
      { day: 'tuesday', startTime: '09:00', endTime: '10:30', location: 'Science Building 105', type: 'lecture' },
      { day: 'thursday', startTime: '09:00', endTime: '10:30', location: 'Science Building 105', type: 'lecture' },
    ],
    moodleCourseId: 'mdl-48236',
  },
  {
    id: 'course-cs340',
    code: 'CS340',
    title: 'Software Engineering',
    description:
      'Software development life cycle, requirements engineering, UML modeling, agile methods, testing, and team-based project delivery.',
    instructor: 'Prof. Daniel Morgan',
    credits: 3,
    color: 'amber',
    meetings: [
      { day: 'monday', startTime: '13:00', endTime: '14:30', location: 'Innovation Center 3.12', type: 'lecture' },
      { day: 'wednesday', startTime: '13:00', endTime: '14:00', location: 'Innovation Center 3.12', type: 'tutorial' },
    ],
    moodleCourseId: 'mdl-48254',
  },
  {
    id: 'course-cs360',
    code: 'CS360',
    title: 'Computer Networks',
    description:
      'Layered network architecture, TCP/IP, routing and switching, subnetting, transport protocols, and network security fundamentals.',
    instructor: 'Dr. Hana Yousef',
    credits: 3,
    color: 'sky',
    meetings: [
      { day: 'tuesday', startTime: '11:00', endTime: '12:30', location: 'Engineering Hall 118', type: 'lecture' },
      { day: 'friday', startTime: '10:00', endTime: '12:00', location: 'Networks Lab N2', type: 'lab' },
    ],
    moodleCourseId: 'mdl-48270',
  },
  {
    id: 'course-math250',
    code: 'MATH250',
    title: 'Linear Algebra',
    description:
      'Systems of linear equations, matrices, vector spaces, linear transformations, determinants, eigenvalues and eigenvectors, with applications to computing.',
    instructor: 'Dr. Samir Nassar',
    credits: 3,
    color: 'rose',
    meetings: [
      { day: 'monday', startTime: '08:30', endTime: '09:30', location: 'Mathematics Building 201', type: 'lecture' },
      { day: 'wednesday', startTime: '08:30', endTime: '09:30', location: 'Mathematics Building 201', type: 'lecture' },
      { day: 'thursday', startTime: '11:00', endTime: '12:00', location: 'Mathematics Building 014', type: 'tutorial' },
    ],
    moodleCourseId: 'mdl-48302',
  },
]
