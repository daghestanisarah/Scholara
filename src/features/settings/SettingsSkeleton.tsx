import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { settingsLayout } from './settingsLayout'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/** Static loading placeholder: the side nav and two section cards. */
export function SettingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your settings" className={settingsLayout.grid}>
      <div className={cn(settingsLayout.nav, 'space-y-2')}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <Block key={index} className="h-9 w-full" />
        ))}
      </div>
      <div className={settingsLayout.content}>
        {[0, 1].map((card) => (
          <Card key={card} className="space-y-4">
            <Block className="h-5 w-40" />
            <Block className="h-4 w-72 max-w-full" />
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => (
                <Block key={index} className="h-10 w-full" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
