import { useCallback, type RefObject } from 'react'

/** After a failed submit, focuses the first invalid field in the form (once React has rendered the errors). */
export function useFirstInvalidFocus(formRef: RefObject<HTMLFormElement | null>) {
  return useCallback(() => {
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    })
  }, [formRef])
}
