/** Section IDs, in page order (also the side nav). */
export const SETTINGS_SECTIONS = [
  { id: 'settings-profile', label: 'Profile' },
  { id: 'settings-appearance', label: 'Appearance' },
  { id: 'settings-study', label: 'Study preferences' },
  { id: 'settings-calendar', label: 'Semester calendar' },
  { id: 'settings-notifications', label: 'Notifications' },
  { id: 'settings-moodle', label: 'Moodle' },
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id']
