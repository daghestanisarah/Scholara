import { useEffect, useState, type RefObject } from 'react'

/**
 * For a sideways-scrolling row: whether content is hidden past its left (`start`) and right (`end`)
 * edges. Drives edge fades that hint "scroll for more" only when there is more (the horizontal twin
 * of `useHasMoreBelow`).
 */
export function useScrollEdges(ref: RefObject<HTMLElement | null>): { start: boolean; end: boolean } {
  const [edges, setEdges] = useState({ start: false, end: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // 1px tolerance for fractional sizes at browser zoom levels
    const update = () => {
      const start = el.scrollLeft > 1
      const end = el.scrollWidth - el.scrollLeft - el.clientWidth > 1
      setEdges((current) => (current.start === start && current.end === end ? current : { start, end }))
    }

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

  return edges
}
