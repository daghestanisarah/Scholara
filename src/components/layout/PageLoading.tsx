/**
 * What a page slot shows while a page's code loads on a cold start (D-035): an empty content area
 * (no spinner, nothing that jumps), plus a status line for screen readers. In-app navigation never
 * shows it: the current page stays until the next one is ready.
 */
export function PageLoading() {
  return (
    <p role="status" className="sr-only">
      Loading page…
    </p>
  )
}
