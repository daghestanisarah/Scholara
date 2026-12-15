import { useEffect, useMemo, useSyncExternalStore } from 'react'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
} from '@/services/notificationService'
import {
  getNotificationSettings,
  updateNotificationSettings,
  type NotificationSettingsPatch,
} from '@/services/notificationSettingsService'
import type { AppNotification, ID, NotificationSettings, NotificationType } from '@/types'
import { getAuthState, onAccountChange } from './useAuth'

/**
 * One shared copy of the notifications **and** the student's notification settings (D-027), so the
 * bell, its panel, the Overview reminders card and Settings → Notifications always agree.
 * Same pattern as `useCurrentStudent`: loaded once through the services, read with
 * `useSyncExternalStore`, and every write publishes to all users at once. Cleared when the account
 * signs out or changes (`onAccountChange`); a load still running for the old account is ignored.
 */
interface NotificationState {
  /** Newest first. Null while loading. */
  notifications: AppNotification[] | null
  settings: NotificationSettings | null
  error: boolean
}

let state: NotificationState = { notifications: null, settings: null, error: false }
let loading: Promise<void> | null = null
/** Bumped on every reset: a load started before it doesn't publish. */
let generation = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function publish(next: Partial<NotificationState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

onAccountChange(() => {
  generation += 1
  loading = null
  publish({ notifications: null, settings: null, error: false })
})

function load() {
  if (getAuthState().status !== 'signed_in') return // nothing to load (e.g. just signed out)
  const started = generation
  loading ??= Promise.all([getNotifications(), getNotificationSettings()])
    .then(([notifications, settings]) => {
      if (started === generation) publish({ notifications, settings, error: false })
    })
    .catch(() => {
      if (started !== generation) return
      loading = null // allow another try
      publish({ error: true })
    })
  return loading
}

/** Loads again after an error (e.g. Settings' "Try again"). */
export function retryNotifications() {
  if (state.error) {
    publish({ error: false })
    void load()
  }
}

/** Overdue alerts can't be turned off (D-026); every other type follows the student's switches. */
function isTypeEnabled(type: NotificationType, settings: NotificationSettings): boolean {
  return type === 'overdue' || settings.enabledTypes[type] !== false
}

function setRead(ids: ID[] | 'all', read: boolean) {
  publish({
    notifications:
      state.notifications?.map((notification) =>
        ids === 'all' || ids.includes(notification.id) ? { ...notification, read } : notification,
      ) ?? null,
  })
}

/** Marks one notification read everywhere at once (reverts if saving fails). */
export async function markNotificationAsRead(id: ID) {
  const wasUnread = state.notifications?.some((notification) => notification.id === id && !notification.read)
  if (!wasUnread) return
  setRead([id], true)
  try {
    await markNotificationRead(id)
  } catch {
    setRead([id], false)
  }
}

/** Marks one notification unread again everywhere, e.g. when an action is undone (reverts if saving fails). */
export async function markNotificationAsUnread(id: ID) {
  const wasRead = state.notifications?.some((notification) => notification.id === id && notification.read)
  if (!wasRead) return
  setRead([id], false)
  try {
    await markNotificationUnread(id)
  } catch {
    setRead([id], true)
  }
}

/**
 * The unread "overdue" notifications about one item (e.g. after it was marked as submitted), or [].
 * Read from the store directly, so it works before or after the store has loaded.
 */
export function unreadOverdueNotificationIds(itemId: ID): ID[] {
  return (state.notifications ?? [])
    .filter((notification) => notification.type === 'overdue' && !notification.read && notification.relatedTo?.id === itemId)
    .map((notification) => notification.id)
}

/** Marks every notification read (reverts if saving fails). */
export async function markAllNotificationsAsRead() {
  const unreadIds = state.notifications?.filter((notification) => !notification.read).map((n) => n.id) ?? []
  if (unreadIds.length === 0) return
  setRead(unreadIds, true)
  try {
    await markAllNotificationsRead()
  } catch {
    setRead(unreadIds, false)
  }
}

/**
 * Saves notification settings (Settings → Notifications). Applies at once, so the bell and the
 * Overview card hide or show types immediately; reverts and re-throws if saving fails.
 */
export async function saveNotificationSettings(patch: NotificationSettingsPatch) {
  const previous = state.settings
  if (previous) publish({ settings: { ...previous, ...patch } })
  try {
    publish({ settings: await updateNotificationSettings(patch) })
  } catch (caught) {
    publish({ settings: previous })
    throw caught
  }
}

/** The raw store: every notification (also disabled types) and the settings. */
export function useNotificationStore(): NotificationState {
  const snapshot = useSyncExternalStore(subscribe, () => state)
  // Also after a reset while still mounted (another account signed in, e.g. in another tab)
  useEffect(() => {
    if (!state.notifications && !state.error) void load()
  }, [snapshot])
  return snapshot
}

/**
 * What the student sees: notifications of enabled types, newest first, and their unread count.
 * `loaded` is false until both notifications and settings have loaded (nothing hidden flashes in).
 */
export function useNotifications(): { notifications: AppNotification[]; unreadCount: number; loaded: boolean } {
  const { notifications, settings } = useNotificationStore()
  return useMemo(() => {
    if (!notifications || !settings) return { notifications: [], unreadCount: 0, loaded: false }
    const visible = notifications.filter((notification) => isTypeEnabled(notification.type, settings))
    return {
      notifications: visible,
      unreadCount: visible.filter((notification) => !notification.read).length,
      loaded: true,
    }
  }, [notifications, settings])
}
