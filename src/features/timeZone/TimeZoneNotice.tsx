import { useState } from 'react'
import { Globe } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { deviceTimeZone, keepStudentTimeZone, shouldShowTimeZoneNotice, timeZoneCity, timeZoneLabel } from '@/lib/timeZone'

interface TimeZoneNoticeProps {
  /** The student's zone (from the profile). */
  timeZone: string
  /** "Use Berlin": saves the device's zone; shows its own toast and throws on failure. */
  onUseDeviceZone: (zone: string) => Promise<void>
  className?: string
}

/**
 * One calm line when the device's time zone isn't the student's (D-068): "Your device is set to
 * Berlin (GMT+1). Scholara uses Amman (GMT+3)." with "Use Berlin" and "Keep Amman". Never switches
 * on its own; "Keep" hides it on this device until the device's zone changes again.
 */
export function TimeZoneNotice({ timeZone, onUseDeviceZone, className }: TimeZoneNoticeProps) {
  const device = deviceTimeZone()
  const [hidden, setHidden] = useState(false)
  const [saving, setSaving] = useState(false)
  if (hidden || !shouldShowTimeZoneNotice(timeZone, device)) return null

  const use = async () => {
    setSaving(true)
    try {
      await onUseDeviceZone(device)
    } catch {
      // The page's toast explains it; the notice stays
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="status"
      className={cn('flex flex-col gap-2 rounded-control border border-line bg-canvas px-3 py-2 text-sm text-ink sm:flex-row sm:items-center', className)}
    >
      <p className="flex min-w-0 flex-1 items-start gap-2">
        <Globe aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-muted" />
        <span>
          Your device is set to {timeZoneLabel(device)}. Scholara uses {timeZoneLabel(timeZone)}.
        </span>
      </p>
      <div className="flex shrink-0 gap-2 pl-6 sm:pl-0">
        <Button variant="secondary" size="sm" loading={saving} onClick={use}>
          Use {timeZoneCity(device)}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={saving}
          onClick={() => {
            keepStudentTimeZone(device)
            setHidden(true)
          }}
        >
          Keep {timeZoneCity(timeZone)}
        </Button>
      </div>
    </div>
  )
}
