/**
 * "Something was saved" (D-060): the services announce every successful create, update and delete,
 * in both data sources, so views that keep their own copy of shared data (the top-bar search index)
 * can reload it without waiting for the next focus or a page reload.
 */
type Listener = () => void

const listeners = new Set<Listener>()

/** Calls `listener` after every successful write; returns the unsubscribe function. */
export function onDataChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function notifyDataChange(): void {
  for (const listener of [...listeners]) listener()
}

type AsyncFunction = (...args: never[]) => Promise<unknown>

/**
 * The same service, with `writes` announcing a change once they succeed (a failed write announces
 * nothing). Reads are passed through untouched.
 */
export function announceWrites<S extends object>(service: S, writes: readonly (keyof S)[]): S {
  const wrapped = { ...service }
  for (const name of writes) {
    const write = service[name] as unknown as AsyncFunction
    const announcing = async (...args: never[]) => {
      const result = await write(...args)
      notifyDataChange()
      return result
    }
    ;(wrapped as Record<keyof S, unknown>)[name] = announcing
  }
  return wrapped
}
