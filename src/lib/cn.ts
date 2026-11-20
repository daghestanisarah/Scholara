/**
 * Joins class names, skipping falsy values:
 *   cn('px-4', isActive && 'bg-primary-50', className)
 *
 * It does NOT resolve conflicting Tailwind classes, so components should only
 * accept `className` for layout (margin, width, grid placement), not to
 * override their own colors or padding.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
