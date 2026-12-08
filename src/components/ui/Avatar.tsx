import { useState } from 'react'
import { cn } from '@/lib/cn'

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl'

const sizeClasses: Record<AvatarSize, string> = {
  sm: 'size-8 text-xs',
  md: 'size-9 text-xs',
  lg: 'size-12 text-sm',
  xl: 'size-20 text-xl',
}

export interface AvatarProps {
  /** Full name; the initials are shown. */
  name: string
  /** Profile photo (URL or data URL). Falls back to the initials if missing or it fails to load. */
  src?: string
  size?: AvatarSize
  className?: string
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

/**
 * Circular avatar: the person's photo when there is one, otherwise their initials.
 * Decorative: always show or label the name next to it.
 */
export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  // Remembers which photo failed, so a new photo is tried again
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showPhoto = Boolean(src) && src !== failedSrc

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-fill font-semibold text-white select-none',
        sizeClasses[size],
        className,
      )}
    >
      {showPhoto ? (
        <img
          src={src}
          alt=""
          draggable={false}
          onError={() => setFailedSrc(src ?? null)}
          className="size-full rounded-full object-cover"
        />
      ) : (
        getInitials(name)
      )}
    </span>
  )
}
