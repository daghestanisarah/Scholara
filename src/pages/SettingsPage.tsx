import { useEffect, useState } from 'react'
import { useBlocker, useLocation } from 'react-router-dom'
import { CircleAlert, RotateCcw } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { Toast } from '@/components/ui/Toast'
import { AppearanceSection } from '@/features/settings/AppearanceSection'
import { CalendarSection } from '@/features/settings/CalendarSection'
import { ConnectMoodleModal } from '@/features/settings/ConnectMoodleModal'
import { MoodleSection } from '@/features/settings/MoodleSection'
import { NotificationsSection } from '@/features/settings/NotificationsSection'
import { ProfileSection } from '@/features/settings/ProfileSection'
import { SettingsNav } from '@/features/settings/SettingsNav'
import { settingsLayout } from '@/features/settings/settingsLayout'
import { SettingsSkeleton } from '@/features/settings/SettingsSkeleton'
import { StudyPreferencesSection } from '@/features/settings/StudyPreferencesSection'
import { useSettingsData } from '@/features/settings/useSettingsData'
import { retryNotifications, saveNotificationSettings, useNotificationStore } from '@/hooks/useNotifications'
import { useNow } from '@/hooks/useNow'
import { useToast } from '@/hooks/useToast'
import { pluralize } from '@/lib/academics'
import { THEME_OPTIONS } from '@/lib/theme'
import { NAV } from '@/routes/navigation'
import { isAuthFailure } from '@/services/authErrors'
import type { NotificationSettingsPatch } from '@/services/notificationSettingsService'

/**
 * Settings: profile, appearance, study preferences, the semester calendar, notifications and the (demo) Moodle connection.
 * Save rule (D-026): switches and single-choice controls apply at once with a "Saved" toast;
 * Profile and Study preferences save with "Save changes" (Cancel restores the saved values).
 */
export default function SettingsPage() {
  const { data, error: settingsError, retry: retrySettings, saveProfile, savePreferences, saveAvatar, removeAvatar, syncNow, connect, disconnect, removeCalendar } =
    useSettingsData()
  // Notification settings come from the shared store, so a switch here updates the bell and the Overview at once
  const { settings: notificationSettings, error: notificationsError } = useNotificationStore()
  const error = settingsError ?? (notificationsError ? 'Your settings could not be loaded.' : null)
  const ready = Boolean(data && notificationSettings)
  const retry = () => {
    retrySettings()
    retryNotifications()
  }
  const location = useLocation()
  const now = useNow()
  const { toast, showToast, dismissToast } = useToast()
  const [profileDirty, setProfileDirty] = useState(false)
  const [studyDirty, setStudyDirty] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [dialog, setDialog] = useState<'connect' | 'disconnect' | 'removeCalendar' | null>(null)
  const [connectKey, setConnectKey] = useState(0)
  const dirty = profileDirty || studyDirty

  // Warn before leaving the page (in-app links) or the site (reload, close) with unsaved changes
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Links like /settings#settings-notifications (bell panel) or #settings-photo (profile menu):
  // once the page has loaded, scroll there and move keyboard focus to that section's heading or control
  useEffect(() => {
    const anchor = decodeURIComponent(location.hash.slice(1))
    if (!ready || !anchor) return
    const target = document.getElementById(anchor)
    if (!target) return
    target.scrollIntoView({ block: target.tagName === 'SECTION' ? 'start' : 'center' })
    const focusTarget = document.getElementById(`${anchor}-heading`) ?? target
    focusTarget.focus({ preventScroll: true })
  }, [ready, location.hash, location.key])

  const header = <PageHeader title={NAV.settings.label} description="Your profile, study preferences, semester calendar, notifications and Moodle connection." />

  if (error) {
    return (
      <>
        {header}
        <Card>
          <EmptyState icon={CircleAlert} title="Something went wrong" description={error} />
          <div className="flex justify-center pb-4">
            <Button variant="secondary" size="sm" icon={RotateCcw} onClick={retry}>
              Try again
            </Button>
          </div>
        </Card>
      </>
    )
  }

  if (!data || !notificationSettings) {
    return (
      <>
        {header}
        <SettingsSkeleton />
      </>
    )
  }

  const saved = (message = 'Saved.') => showToast({ tone: 'success', message })
  const failed = (message: string) => showToast({ tone: 'danger', message })

  const handleNotifications = (patch: NotificationSettingsPatch) => {
    saveNotificationSettings(patch).then(
      () => saved(),
      () => failed('Your notification settings could not be saved. Please try again.'),
    )
  }

  const unsavedSections = [profileDirty && 'Profile', studyDirty && 'Study preferences'].filter(Boolean).join(' and ')

  return (
    <>
      {header}

      <div className={settingsLayout.grid}>
        <SettingsNav className={settingsLayout.nav} />

        <div className={settingsLayout.content}>
          <ProfileSection
            student={data.student}
            onDirtyChange={setProfileDirty}
            onUploadPhoto={async (dataUrl) => {
              try {
                await saveAvatar(dataUrl)
                saved('Photo updated.')
              } catch (caught) {
                failed('Your photo could not be saved. Please try again.')
                throw caught
              }
            }}
            onRemovePhoto={async () => {
              try {
                await removeAvatar()
                saved('Photo removed.')
              } catch (caught) {
                failed('Your photo could not be removed. Please try again.')
                throw caught
              }
            }}
            onSave={async (patch) => {
              try {
                const student = await saveProfile(patch)
                const emailWaits = student.pendingEmail !== undefined && student.email !== patch.email.trim()
                saved(
                  emailWaits
                    ? 'Saved your profile. Your email changes once you open the links we sent to both addresses.'
                    : 'Saved your profile.',
                )
                return student
              } catch (caught) {
                failed(isAuthFailure(caught) ? caught.message : 'Your profile could not be saved. Please try again.')
                throw caught
              }
            }}
          />

          <AppearanceSection
            onChanged={(preference) =>
              saved(`Saved. Theme: ${THEME_OPTIONS.find((option) => option.value === preference)?.label ?? preference}.`)
            }
          />

          <StudyPreferencesSection
            preferences={data.student.preferences}
            courseHours={data.courseHours}
            onDirtyChange={setStudyDirty}
            onSave={async (preferences) => {
              try {
                await savePreferences(preferences)
                saved('Saved your study preferences.')
              } catch (caught) {
                failed('Your study preferences could not be saved. Please try again.')
                throw caught
              }
            }}
          />

          <CalendarSection calendar={data.calendar} semester={data.student.semester} now={now} onRemove={() => setDialog('removeCalendar')} />

          <NotificationsSection settings={notificationSettings} now={now} onChange={handleNotifications} />

          <MoodleSection
            moodle={data.moodle}
            now={now}
            syncing={syncing}
            onSync={async () => {
              setSyncing(true)
              try {
                await syncNow()
                saved('Sync finished. Demo: no data was downloaded.')
              } catch {
                failed('Moodle could not be synced. Please try again.')
              } finally {
                setSyncing(false)
              }
            }}
            onDisconnect={() => setDialog('disconnect')}
            onConnect={() => {
              setConnectKey((key) => key + 1)
              setDialog('connect')
            }}
          />
        </div>
      </div>

      <ConnectMoodleModal
        key={connectKey}
        open={dialog === 'connect'}
        defaultSiteUrl={data.moodle.siteUrl}
        onClose={() => setDialog(null)}
        onSubmit={async (input) => {
          await connect(input)
          setDialog(null)
          saved('Moodle connected (demo).')
        }}
      />

      <ConfirmModal
        open={dialog === 'disconnect'}
        title="Disconnect Moodle?"
        confirmLabel="Disconnect"
        confirmVariant="danger"
        onCancel={() => setDialog(null)}
        onConfirm={async () => {
          try {
            await disconnect()
            saved('Moodle disconnected.')
          } catch {
            failed('Moodle could not be disconnected. Please try again.')
          }
          setDialog(null)
        }}
      >
        <p>Scholara will stop syncing your courses, assignments and materials from Moodle.</p>
        <p>Everything already in Scholara stays, including your own notes and uploads. You can connect again at any time.</p>
      </ConfirmModal>

      <ConfirmModal
        open={dialog === 'removeCalendar'}
        title="Remove your semester calendar?"
        confirmLabel="Remove calendar"
        confirmVariant="danger"
        onCancel={() => setDialog(null)}
        onConfirm={async () => {
          try {
            await removeCalendar()
            saved('Semester calendar removed.')
          } catch {
            failed('Your semester calendar could not be removed. Please try again.')
          }
          setDialog(null)
        }}
      >
        <p>
          All {pluralize(data.calendar?.events.length ?? 0, 'date')} will be removed from the Semester calendar, the Study
          Planner and the Overview.
        </p>
        <p>Your courses, exams and study sessions stay. You can upload a calendar again at any time.</p>
      </ConfirmModal>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave without saving"
        cancelLabel="Stay on this page"
        confirmVariant="danger"
        onCancel={() => blocker.reset?.()}
        onConfirm={async () => blocker.proceed?.()}
      >
        <p>You have unsaved changes in {unsavedSections || 'your settings'}. If you leave now, they will be lost.</p>
      </ConfirmModal>

      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  )
}
