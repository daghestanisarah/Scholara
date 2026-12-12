import { useStoredFlag } from '@/hooks/useStoredFlag'

/** localStorage key for "side panel hidden" (a per-device display preference, like the theme). */
const PANEL_STORAGE_KEY = 'scholara-assistant-panel'
/** Stored as before useStoredFlag existed: "hidden", or nothing when shown. */
const PANEL_VALUES = { on: 'shown', off: 'hidden' }

/**
 * Whether the AI Assistant's side panel (Context + Conversations) is hidden from `xl` (D-036).
 * Remembered on this device. Below `xl` the panel always shows under the chat.
 */
export function useAssistantPanel(): { panelHidden: boolean; togglePanel: () => void } {
  const [panelShown, setPanelShown] = useStoredFlag(PANEL_STORAGE_KEY, true, PANEL_VALUES)
  return { panelHidden: !panelShown, togglePanel: () => setPanelShown(!panelShown) }
}
