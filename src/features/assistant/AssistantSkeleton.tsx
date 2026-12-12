import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { assistantLayout } from './assistantLayout'

function Block({ className }: { className: string }) {
  return <div className={cn('rounded bg-line', className)} />
}

/**
 * Static loading placeholder in the shape of the chat (header, one-line demo notice, welcome,
 * tools row + message box) and the side panel, which stays hidden from `xl` if the student hid it.
 */
export function AssistantSkeleton({ panelHidden = false }: { panelHidden?: boolean }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading the AI Assistant"
      className={panelHidden ? assistantLayout.gridPanelHidden : assistantLayout.grid}
    >
      <Card padding="none" className={assistantLayout.chat}>
        <div className="space-y-2 border-b border-line px-4 py-3 sm:px-5 short:py-2">
          <Block className="h-5 w-48" />
          <Block className="h-3 w-32" />
        </div>
        <div className="border-b border-line px-4 py-2 sm:px-5">
          <Block className="h-3 w-72 max-w-full" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6">
          <Block className="size-9" />
          <Block className="h-5 w-72 max-w-full" />
          <Block className="h-4 w-96 max-w-full" />
        </div>
        <div className="space-y-2 border-t border-line px-4 py-3 sm:px-5 short:py-2.5">
          <Block className="h-8 w-80 max-w-full" />
          <Block className="h-10 w-full" />
        </div>
      </Card>
      <div className={cn(assistantLayout.aside, panelHidden && assistantLayout.asideHidden)}>
        <Card className="space-y-4">
          <Block className="h-4 w-24" />
          <Block className="h-10 w-full" />
          <Block className="h-10 w-full" />
          <Block className="h-24 w-full" />
        </Card>
        <Card className="space-y-3">
          <Block className="h-4 w-32" />
          {[0, 1, 2].map((index) => (
            <Block key={index} className="h-10 w-full" />
          ))}
        </Card>
      </div>
    </div>
  )
}
