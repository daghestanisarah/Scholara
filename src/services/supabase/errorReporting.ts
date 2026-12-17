/** Adds an error report to `error_reports` (D-065). Students can add reports but not read them. */
import type { ErrorReport } from '@/lib/errorReport'
import { supabase } from './client'

export async function supabaseSendReport(report: ErrorReport): Promise<void> {
  // No `.select()`: there is no right to read the row back. A refused report is simply lost
  await supabase().from('error_reports').insert({
    kind: report.kind,
    message: report.message,
    stack: report.stack,
    route: report.route,
    app_version: report.appVersion,
    user_agent: report.userAgent,
  })
}
