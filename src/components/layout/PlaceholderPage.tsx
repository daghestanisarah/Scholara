import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/layout/PageHeader'
import type { NavItem } from '@/routes/navigation'

interface PlaceholderPageProps {
  /** The page's navigation entry (provides title, description and icon). */
  page: NavItem
  /** What the finished section will include. */
  plannedFeatures: string[]
}

/**
 * Temporary "coming soon" content for sections that aren't built yet.
 * Delete its usage from a page once that page is implemented.
 */
export function PlaceholderPage({ page, plannedFeatures }: PlaceholderPageProps) {
  const Icon = page.icon

  return (
    <>
      <PageHeader title={page.label} description={page.description} />
      <Card padding="lg">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-control bg-primary-50 text-primary-600">
            <Icon aria-hidden="true" className="size-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-h3 text-ink">This section is coming soon</h2>
            <p className="mt-1 text-ink-muted">Here’s what it will include:</p>
            <ul className="mt-4 space-y-2.5">
              {plannedFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary-300" />
                  <span className="text-ink">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </>
  )
}
