import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useGlobalLoadingStore } from '@/lib/loading-store'

export function GlobalLoadingBar() {
  const activeRequests = useGlobalLoadingStore((s) => s.activeRequests)
  const activeMutations = useGlobalLoadingStore((s) => s.activeMutations)
  const [visible, setVisible] = React.useState(false)

  // Slight delay for super-fast reads so there's zero flicker; instant for mutations
  React.useEffect(() => {
    if (activeMutations > 0) {
      setVisible(true)
      return
    }
    if (activeRequests > 0) {
      const t = window.setTimeout(() => setVisible(true), 120)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => setVisible(false), 180)
    return () => window.clearTimeout(t)
  }, [activeRequests, activeMutations])

  const isAr =
    typeof document !== 'undefined' &&
    (document.documentElement.dir === 'rtl' || document.documentElement.lang === 'ar')

  return (
    <>
      <style>{`
        @keyframes globalProgressSlide {
          0% { transform: translateX(-100%); width: 35%; }
          50% { transform: translateX(65%); width: 55%; }
          100% { transform: translateX(260%); width: 35%; }
        }
      `}</style>

      {/* Top viewport indeterminate progress bar for ANY active request */}
      <div
        className={`fixed top-0 inset-x-0 z-[9999] h-[3px] pointer-events-none transition-opacity duration-200 overflow-hidden bg-transparent ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className='h-full rounded-full bg-gradient-to-r from-transparent via-[#3EEA85] to-[#00d632] shadow-[0_0_12px_rgba(62,234,133,0.85)]'
          style={{
            animation: visible ? 'globalProgressSlide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite' : 'none',
          }}
        />
      </div>

      {/* Subtle floating saving/syncing badge during mutations (POST / PUT / DELETE) */}
      {activeMutations > 0 && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className='fixed bottom-4 end-4 z-[9998] pointer-events-none flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#111213]/95 dark:bg-[#1E1F20]/95 text-white border border-[#3EEA85]/35 shadow-xl text-xs font-bold backdrop-blur-sm'
        >
          <Loader2 className='size-3.5 animate-spin text-[#3EEA85]' />
          <span>{isAr ? 'جاري حفظ البيانات...' : 'Saving changes...'}</span>
        </div>
      )}
    </>
  )
}

/**
 * Reusable pulsing skeleton rows for tables while initial data is loading from Supabase.
 */
export function TableLoadingRows({
  cols,
  rows = 5,
}: {
  cols: number
  rows?: number
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={`skel-row-${rIdx}`} className='border-b border-border/40'>
          {Array.from({ length: cols }).map((__, cIdx) => (
            <td key={`skel-cell-${rIdx}-${cIdx}`} className='p-3.5'>
              <div
                className={`h-4 rounded-md bg-muted/70 animate-pulse ${
                  cIdx === 0 ? 'w-32' : cIdx === cols - 1 ? 'w-16 ms-auto' : 'w-20'
                }`}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}
