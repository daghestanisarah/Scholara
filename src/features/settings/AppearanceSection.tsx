import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useTheme } from '@/hooks/useTheme'
import { THEME_OPTIONS, type ThemePreference } from '@/lib/theme'
import { SettingsSection } from './SettingsSection'

interface AppearanceSectionProps {
  /** Called after the theme changed (the page shows a "Saved" toast). */
  onChanged: (preference: ThemePreference) => void
}

/** Theme picker: applies at once and is saved on this device. */
export function AppearanceSection({ onChanged }: AppearanceSectionProps) {
  const { preference, resolvedTheme, setPreference } = useTheme()

  return (
    <SettingsSection
      id="settings-appearance"
      title="Appearance"
      description="How Scholara looks on this device."
    >
      <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-ink">
        Theme
      </p>
      <SegmentedControl
        label="Theme"
        options={THEME_OPTIONS}
        value={preference}
        onChange={(next) => {
          if (next === preference) return
          setPreference(next)
          onChanged(next)
        }}
        className="sm:w-fit"
        fullWidth
      />
      <p className="mt-2 text-xs text-ink-muted">
        System follows your device’s light or dark setting and switches automatically
        {preference === 'system' ? ` (now ${resolvedTheme}).` : '.'} Your choice is saved in this browser only.
      </p>
    </SettingsSection>
  )
}
