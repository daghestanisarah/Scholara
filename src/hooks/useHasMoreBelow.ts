import { useEffect, useState, type RefObject } from 'react'

/**
 * True while a scroll container has content hidden below its visible area.
 * Drives a bottom fade that hints "scroll for more" only when there is more.
 */
export function useHasMoreBelow(ref: RefObject<HTMLElement | null>): boolean {
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // 1px tolerance for fractional sizes at browser zoom levels
    const update = () => setHasMore(el.scrollHeight - el.scrollTop - el.clientHeight > 1)

    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    for (const child of el.children) observer.observe(child)

    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [ref])

  return hasMore
}
