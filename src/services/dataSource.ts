/**
 * The build's data source (D-053) and the switch each service uses to pick its implementation.
 * Pages, features and stores never read it: they call the same service functions in both modes.
 */
import { parseDataSource, type DataSource } from '@/lib/dataSource'

/** Checked once at start-up: an unknown VITE_DATA_SOURCE stops the app (the build refuses it too). */
export const DATA_SOURCE: DataSource = parseDataSource(import.meta.env.VITE_DATA_SOURCE)

/**
 * True in supabase builds. Each service picks its implementation with it, e.g.
 * `export const { getCourses }: CourseService = IS_SUPABASE ? supabaseCourseService : mockCourseService`.
 * Vite writes VITE_DATA_SOURCE into the code at build time, so this is a constant the bundler
 * evaluates: the other implementation (and supabase-js, in mock builds) is left out of the bundle.
 * Keep the comparison written out like this; a function call such as `pick({ mock, supabase })`
 * would keep both implementations.
 */
export const IS_SUPABASE = import.meta.env.VITE_DATA_SOURCE === 'supabase'
