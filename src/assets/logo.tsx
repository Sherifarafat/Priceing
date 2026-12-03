import { type SVGProps } from 'react'
import { cn } from '@/lib/utils'

export function Logo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      id='brand-logo'
      viewBox='0 0 512 512'
      xmlns='http://www.w3.org/2000/svg'
      height='28'
      width='28'
      fill='none'
      className={cn('size-7 shrink-0', className)}
      {...props}
    >
      <title>Green POS</title>
      <rect width='512' height='512' rx='112' fill='#02F948' />
      <path
        d='M224 123H398V297H354V198L156 396L125 365L323 167H224V123Z'
        fill='#000000'
      />
    </svg>
  )
}
