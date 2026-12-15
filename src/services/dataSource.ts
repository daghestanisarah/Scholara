/**
 * The build's data source (D-053) and the switch each service uses to pick its implementation.
 * Pages, features and stores never read it: they call the same service functions in both modes.
 */
import { parseDataSource, type DataSource } from '@/lib/dataSource'

export const DATA_SOURCE: DataSource = parseDataSource(import.meta.env.VITE_DATA_SOURCE)

/**
 * The implementation of a service for this build, e.g.
 * `export const { getCourses } = bySource({ mock: mockCourses, supabase: supabaseCourses })`.
 * VITE_DATA_SOURCE is fixed at build time, so the bundle only runs one of them.
 */
export function bySource<T>(implementations: Record<DataSource, T>): T {
  return implementations[DATA_SOURCE]
}
