import { type SVGProps } from 'react'
import { cn } from '@/lib/utils'

interface BrandLogoMarkProps extends SVGProps<SVGSVGElement> {
  inverted?: boolean
}

export function BrandLogoMark({
  inverted = false,
  className,
  ...props
}: BrandLogoMarkProps) {
  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox='0 0 512 512'
      fill='none'
      aria-hidden='true'
      className={cn('size-9 shrink-0 select-none', className)}
      {...props}
    >
      <rect
        width='512'
        height='512'
        rx='112'
        fill={inverted ? '#061006' : '#02F948'}
      />
      <path
        d='M224 123H398V297H354V198L156 396L125 365L323 167H224V123Z'
        fill={inverted ? '#02F948' : '#000000'}
      />
    </svg>
  )
}

interface GreenScanLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showText?: boolean
  inverted?: boolean
  className?: string
}

export function GreenScanLogo({
  size = 'md',
  showText = true,
  inverted = false,
  className,
}: GreenScanLogoProps) {
  const boxClasses =
    size === 'sm'
      ? 'size-9'
      : size === 'lg'
        ? 'size-13'
        : 'size-10'

  const textClasses =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
        ? 'text-2xl'
        : 'text-xl'

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <BrandLogoMark
        inverted={inverted}
        className={cn(boxClasses, 'drop-shadow-xs')}
      />

      {showText && (
        <span className={cn('font-extrabold tracking-tight text-foreground', textClasses)}>
          Green POS
        </span>
      )}
    </div>
  )
}
