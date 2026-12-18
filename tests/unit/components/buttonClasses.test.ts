/** The button look: a delete button has its own variant, so its red text can't lose to the ghost's ink. */
import { describe, expect, it } from 'vitest'
import { buttonClasses } from '@/components/ui/buttonClasses'

describe('buttonClasses', () => {
  it('"danger-ghost" is red text on no fill, with the danger-soft hover, and no other text colour', () => {
    const classes = buttonClasses({ variant: 'danger-ghost' }).split(' ')
    expect(classes).toEqual(expect.arrayContaining(['text-danger', 'hover:bg-danger-soft']))
    // `cn` doesn't resolve conflicts: a second text colour would decide by CSS order (the old bug)
    expect(classes.filter((name) => /^(hover:|active:)?text-(ink|primary|white|danger)/.test(name))).toEqual(['text-danger'])
    expect(classes.some((name) => name.startsWith('bg-'))).toBe(false)
  })
})
