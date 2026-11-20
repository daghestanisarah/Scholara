import { cn } from '@/lib/cn'

/** The official Scholara logo (public/brand/scholara-logo.png). Never recreate or edit it. */
const LOGO_SRC = '/brand/scholara-logo.png'
/** Intrinsic size of the file, so the browser reserves space and never distorts it. */
const LOGO_WIDTH = 1536
const LOGO_HEIGHT = 1024

export interface LogoProps {
  /** Set the HEIGHT only (e.g. "h-24"). The width follows automatically, so the aspect ratio is preserved. */
  className?: string
}

/**
 * Renders the logo image unmodified.
 * The file has a solid white background and generous built-in padding, so
 * place it on white (`bg-surface`) areas.
 */
export function Logo({ className = 'h-24' }: LogoProps) {
  return (
    <img
      src={LOGO_SRC}
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      alt="Scholara"
      className={cn('w-auto object-contain select-none', className)}
      draggable={false}
    />
  )
}
