import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface TextLinkProps {
  to: string
  children: string
  className?: string
}

/** Navy text link with a trailing arrow, e.g. "View all" in a CardHeader. */
export function TextLink({ to, children, className }: TextLinkProps) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center gap-1 rounded-control text-sm font-medium whitespace-nowrap text-primary-600 transition-colors hover:text-primary-700',
        className,
      )}
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  )
}
