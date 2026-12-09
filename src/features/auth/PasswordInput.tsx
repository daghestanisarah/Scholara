import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input, type InputProps } from '@/components/ui/Input'

/**
 * Password field with an icon-only Show/Hide toggle in Input's trailing slot.
 * Set `autoComplete` to "current-password" (sign in) or "new-password" (sign up).
 */
export function PasswordInput(props: Omit<InputProps, 'type' | 'trailing' | 'icon'>) {
  const [visible, setVisible] = useState(false)
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((shown) => !shown)}
          className="flex size-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          {visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
        </button>
      }
    />
  )
}
