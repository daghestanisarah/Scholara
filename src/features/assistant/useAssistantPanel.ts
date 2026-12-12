import { useState } from 'react'

/** localStorage key for "side panel hidden" (a per-device display preference, like the theme). */
const PANEL_STORAGE_KEY = 'scholara-assistant-panel'

function readPanelHidden(): boolean {
  try {
    return window.localStorage.getItem(PANEL_STORAGE_KEY) === 'hidden'
  } catch {
    return false // storage blocked: the panel shows
  }
}

function storePanelHidden(hidden: boolean) {
  try {
    if (hidden) window.localStorage.setItem(PANEL_STORAGE_KEY, 'hidden')
    else window.localStorage.removeItem(PANEL_STORAGE_KEY)
  } catch {
    // Storage blocked: the choice lasts until reload
  }
}

/**
 * Whether the AI Assistant's side panel (Context + Conversations) is hidden from `xl` (D-036).
 * Remembered on this device. Below `xl` the panel always shows under the chat.
 */
export function useAssistantPanel(): { panelHidden: boolean; togglePanel: () => void } {
  const [panelHidden, setPanelHidden] = useState(readPanelHidden)
  const togglePanel = () => {
    const next = !panelHidden
    storePanelHidden(next)
    setPanelHidden(next)
  }
  return { panelHidden, togglePanel }
}
