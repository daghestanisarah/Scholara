import { Info, Link2, Link2Off, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { pluralize } from '@/lib/academics'
import { formatRelativeTime } from '@/lib/dates'
import type { MoodleConnection } from '@/types'
import { SettingsSection } from './SettingsSection'

interface MoodleSectionProps {
  moodle: MoodleConnection
  now: Date
  syncing: boolean
  onSync: () => void
  onDisconnect: () => void
  onConnect: () => void
}

/** "moodle.example.edu" from "https://moodle.example.edu" */
function siteHost(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

/** Connection status, Sync now, Disconnect / Connect Moodle. Demo only: nothing is fetched. */
export function MoodleSection({ moodle, now, syncing, onSync, onDisconnect, onConnect }: MoodleSectionProps) {
  const connected = moodle.status === 'connected'

  return (
    <SettingsSection
      id="settings-moodle"
      title="Moodle connection"
      description="Bring in your courses, assignments and materials from your university’s Moodle."
    >
      <p className="mb-5 flex items-start gap-2 rounded-control bg-primary-50 px-3 py-2 text-xs text-primary-700">
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
        <span>
          <span className="font-medium">Demo mode.</span> Scholara isn’t linked to a real Moodle yet. Connecting, syncing
          and disconnecting only change this demo; nothing is downloaded, and no password is ever asked for or stored.
        </span>
      </p>

      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-muted">Status</dt>
          <dd className="mt-1">
            <Badge tone={connected ? 'success' : 'neutral'}>{connected ? 'Connected' : 'Not connected'}</Badge>
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-ink-muted">Moodle site</dt>
          <dd className="mt-1 truncate text-sm text-ink">{moodle.siteUrl ? siteHost(moodle.siteUrl) : 'Not set'}</dd>
        </div>
        {connected && (
          <>
            <div className="min-w-0">
              <dt className="text-xs text-ink-muted">Username</dt>
              <dd className="mt-1 truncate text-sm text-ink">{moodle.username}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Last synced</dt>
              <dd className="mt-1 text-sm text-ink">
                {moodle.lastSyncedAt ? formatRelativeTime(moodle.lastSyncedAt, now) : 'Never'} ·{' '}
                {pluralize(moodle.syncedCourseCount, 'course')}
              </dd>
            </div>
          </>
        )}
      </dl>

      <div className="mt-5 flex flex-col gap-2 border-t border-line pt-5 sm:flex-row">
        {connected ? (
          <>
            <Button variant="secondary" icon={RefreshCw} loading={syncing} onClick={onSync}>
              {syncing ? 'Syncing…' : 'Sync now'}
            </Button>
            <Button variant="ghost" icon={Link2Off} onClick={onDisconnect} disabled={syncing}>
              Disconnect
            </Button>
          </>
        ) : (
          <Button icon={Link2} onClick={onConnect}>
            Connect Moodle
          </Button>
        )}
      </div>
    </SettingsSection>
  )
}
