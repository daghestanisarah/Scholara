import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { COMPLEXITY_LABEL } from '@/lib/academics'
import { addDays, formatShortDate, startOfDay } from '@/lib/dates'
import type { NotificationSettingsPatch } from '@/services/notificationSettingsService'
import type { Complexity, NotificationSettings, NotificationType } from '@/types'
import { SettingsSection } from './SettingsSection'

interface NotificationsSectionProps {
  settings: NotificationSettings
  now: Date
  /** Applies at once; the page saves it and shows a toast. */
  onChange: (patch: NotificationSettingsPatch) => void
}

const GROUPS: { title: string; types: { type: NotificationType; label: string; description: string }[] }[] = [
  {
    title: 'Deadlines',
    types: [
      {
        type: 'deadline_reminder',
        label: 'Deadline reminders',
        description: 'Before assignments and projects are due, starting earlier for harder work.',
      },
      { type: 'overdue', label: 'Overdue alerts', description: 'When something passes its due date without being submitted.' },
    ],
  },
  {
    title: 'Exams',
    types: [{ type: 'exam_reminder', label: 'Exam reminders', description: 'Before quizzes, midterms and finals.' }],
  },
  {
    title: 'Course updates',
    types: [
      { type: 'new_material', label: 'New materials', description: 'When new slides, readings or lab sheets are added.' },
      { type: 'grade_posted', label: 'Grades', description: 'When a grade is posted for your work.' },
      { type: 'schedule_update', label: 'Schedule changes', description: 'When your study plan changes.' },
    ],
  },
  {
    title: 'Tips',
    types: [{ type: 'study_tip', label: 'Study tips', description: 'Occasional suggestions to study more effectively.' }],
  },
]

/** Overdue alerts can't be turned off (D-026). */
const LOCKED: Partial<Record<NotificationType, string>> = {
  overdue: 'Always on, so nothing slips through.',
}

const LEAD_DAY_OPTIONS = [1, 2, 3, 4, 5, 7, 10, 14]
const COMPLEXITIES: Complexity[] = ['low', 'medium', 'high']
/** The example deadline used in the hints: two weeks from today. */
const EXAMPLE_DAYS_AHEAD = 14

function GroupTitle({ children }: { children: string }) {
  return <h3 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{children}</h3>
}

/** Switches per notification type, reminder lead times by complexity, and channels. Everything applies at once. */
export function NotificationsSection({ settings, now, onChange }: NotificationsSectionProps) {
  const exampleDue = addDays(startOfDay(now), EXAMPLE_DAYS_AHEAD)
  const deadlinesOn = settings.enabledTypes.deadline_reminder

  return (
    <SettingsSection
      id="settings-notifications"
      title="Notifications & reminders"
      description="Choose what Scholara reminds you about and how early. Changes are saved straight away."
    >
      <div className="space-y-6">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <GroupTitle>{group.title}</GroupTitle>
            <div className="divide-y divide-line">
              {group.types.map(({ type, label, description }) => (
                <Switch
                  key={type}
                  label={label}
                  description={description}
                  checked={LOCKED[type] ? true : settings.enabledTypes[type]}
                  disabled={Boolean(LOCKED[type])}
                  disabledReason={LOCKED[type]}
                  onChange={(checked) => onChange({ enabledTypes: { ...settings.enabledTypes, [type]: checked } })}
                />
              ))}
            </div>
          </div>
        ))}

        <div>
          <GroupTitle>Start reminding me</GroupTitle>
          <p className="mt-1 mb-3 text-sm text-ink-muted">
            How many days before a deadline reminders start, by the assignment’s complexity.
            {!deadlinesOn && ' Turn on deadline reminders to use these.'}
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {COMPLEXITIES.map((complexity) => {
              const days = settings.reminderLeadDays[complexity]
              return (
                <Select
                  key={complexity}
                  label={`${COMPLEXITY_LABEL[complexity]} complexity`}
                  value={String(days)}
                  disabled={!deadlinesOn}
                  onChange={(event) =>
                    onChange({ reminderLeadDays: { ...settings.reminderLeadDays, [complexity]: Number(event.target.value) } })
                  }
                  hint={`Due ${formatShortDate(exampleDue)}: reminders start ${formatShortDate(addDays(exampleDue, -days))}.`}
                >
                  {LEAD_DAY_OPTIONS.map((option) => (
                    <option key={option} value={String(option)}>
                      {option === 1 ? '1 day before' : `${option} days before`}
                    </option>
                  ))}
                </Select>
              )
            })}
          </div>
        </div>

        <div>
          <GroupTitle>Channels</GroupTitle>
          <div className="divide-y divide-line">
            <Switch
              label="In-app"
              description="Notifications appear in Scholara’s bell menu and Notifications page."
              checked
              disabled
              disabledReason="Always on: this is where all your reminders live."
              onChange={() => undefined}
            />
            <Switch
              label="Email"
              description="Sent once Scholara is connected to a server."
              checked={settings.emailEnabled}
              onChange={(checked) => onChange({ emailEnabled: checked })}
            />
          </div>
        </div>
      </div>
    </SettingsSection>
  )
}
