import type { Project } from '@/types'
import { daysFromNow } from './dateHelpers'

/** Course projects: one team project, one individual project, one not started yet. */
export const mockProjects: Project[] = [
  {
    id: 'proj-cs340-1',
    courseId: 'course-cs340',
    source: 'moodle',
    title: 'Team Project: Campus Event Booking App',
    description:
      'Design and build a web application that lets students discover and book campus events, following an agile process with two-week sprints.',
    startDate: daysFromNow(-42, '09:00'),
    dueDate: daysFromNow(25),
    status: 'in_progress',
    complexity: 'high',
    priority: 'high',
    weight: 30,
    teamMembers: ['Lina Haddad', 'Yousef Amin', 'Sara Mansour', 'Karim Aziz'],
    milestones: [
      { id: 'ms-cs340-1-1', title: 'Project proposal', dueDate: daysFromNow(-32), completed: true },
      { id: 'ms-cs340-1-2', title: 'Requirements specification (SRS)', dueDate: daysFromNow(-5), completed: true },
      { id: 'ms-cs340-1-3', title: 'Working prototype demo', dueDate: daysFromNow(8), completed: false },
      { id: 'ms-cs340-1-4', title: 'Testing report', dueDate: daysFromNow(18), completed: false },
      { id: 'ms-cs340-1-5', title: 'Final presentation and code submission', dueDate: daysFromNow(25), completed: false },
    ],
    estimatedHours: 0,
    maxGrade: 100,
  },
  {
    id: 'proj-cs315-1',
    courseId: 'course-cs315',
    source: 'moodle',
    title: 'Database Project: Clinic Management System',
    description:
      'Individually design, normalize and implement a PostgreSQL database for a small clinic (patients, doctors, appointments, prescriptions), with 15 reporting queries.',
    startDate: daysFromNow(-20, '09:00'),
    dueDate: daysFromNow(14),
    status: 'in_progress',
    complexity: 'high',
    priority: 'medium',
    weight: 20,
    teamMembers: [],
    milestones: [
      { id: 'ms-cs315-1-1', title: 'ER diagram and schema design', dueDate: daysFromNow(-6), completed: true },
      { id: 'ms-cs315-1-2', title: 'Tables, constraints and sample data', dueDate: daysFromNow(5), completed: false },
      { id: 'ms-cs315-1-3', title: 'Reporting queries and final report', dueDate: daysFromNow(14), completed: false },
    ],
    estimatedHours: 0,
    maxGrade: 100,
  },
  {
    id: 'proj-cs360-1',
    courseId: 'course-cs360',
    source: 'moodle',
    title: 'Network Design Project: Small Office Network',
    description:
      'In pairs, design and simulate a small-office network in Cisco Packet Tracer with VLANs, subnetting, DHCP and inter-VLAN routing.',
    startDate: daysFromNow(3, '09:00'),
    dueDate: daysFromNow(30),
    status: 'not_started',
    complexity: 'medium',
    priority: 'low',
    weight: 15,
    teamMembers: ['Lina Haddad', 'Omar Fares'],
    milestones: [
      { id: 'ms-cs360-1-1', title: 'Topology and addressing plan', dueDate: daysFromNow(12), completed: false },
      { id: 'ms-cs360-1-2', title: 'Packet Tracer simulation', dueDate: daysFromNow(24), completed: false },
      { id: 'ms-cs360-1-3', title: 'Final report', dueDate: daysFromNow(30), completed: false },
    ],
    estimatedHours: 0,
    maxGrade: 100,
  },
]
