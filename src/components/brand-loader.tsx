import * as React from 'react'
import { cn } from '@/lib/utils'

interface BrandLoaderProps {
  className?: string
  /** Shows a subtle expanding neon-green pulse ring around the logo (best for medium/large loaders) */
  ring?: boolean
  /** Inverts the logo colors (dark squircle + green arrow) for green backgrounds */
  inverted?: boolean
}

/**
 * Animated Green POS brand loader built from the official project logo.
 * The black diagonal arrow smoothly launches up-right and glides back in
 * inside the clipped neon-green squircle.
 */
export function BrandLoader({
  className,
  ring = false,
  inverted = false,
}: BrandLoaderProps) {
  const rawId = React.useId()
  const clipId = `brand-loader-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <span
      role='status'
      aria-label='Loading'
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 align-middle select-none',
        className || 'size-5'
      )}
    >
      {ring && (
        <span
          aria-hidden='true'
          className={cn(
            'pointer-events-none absolute inset-0 rounded-[24%] border-2',
            inverted ? 'border-[#061006]/45' : 'border-[#02F948]/60'
          )}
          style={{
            animation: 'brandRingExpand 1.3s cubic-bezier(0.22, 1, 0.36, 1) infinite',
          }}
        />
      )}

      <svg
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 512 512'
        fill='none'
        className='size-full overflow-visible'
        style={{
          animation: ring
            ? 'brandLogoPulse 1.3s ease-in-out infinite'
            : undefined,
        }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect width='512' height='512' rx='112' />
          </clipPath>
        </defs>

        <rect
          width='512'
          height='512'
          rx='112'
          fill={inverted ? '#061006' : '#02F948'}
        />

        <g clipPath={`url(#${clipId})`}>
          <path
            d='M224 123H398V297H354V198L156 396L125 365L323 167H224V123Z'
            fill={inverted ? '#02F948' : '#000000'}
            style={{
              animation: 'brandArrowLaunch 1.25s cubic-bezier(0.65, 0, 0.35, 1) infinite',
            }}
          />
        </g>
      </svg>
    </span>
  )
}
