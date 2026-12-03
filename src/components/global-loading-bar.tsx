import * as React from 'react'
import { useGlobalLoadingStore } from '@/lib/loading-store'
import { BrandLoader } from '@/components/brand-loader'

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
          className='h-full rounded-full bg-gradient-to-r from-transparent via-[#02F948] to-[#00d632] shadow-[0_0_12px_rgba(2,249,72,0.85)]'
          style={{
            animation: visible
              ? 'globalProgressSlide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite'
              : 'none',
          }}
        />
      </div>

      {/* Floating Green POS brand loader badge during active mutations (POST / PUT / DELETE) */}
      {activeMutations > 0 && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className='fixed bottom-4 end-4 z-[9998] pointer-events-none flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#111213]/95 dark:bg-[#1E1F20]/95 text-white border border-[#02F948]/35 shadow-xl text-xs font-bold backdrop-blur-sm'
        >
          <BrandLoader className='size-4.5' />
          <span>{isAr ? 'جاري حفظ البيانات...' : 'Saving changes...'}</span>
        </div>
      )}
    </>
  )
}

/**
 * Reusable centered Green POS brand loader for tables while initial data loads from Supabase.
 */
export function TableLoadingRows({
  cols,
}: {
  cols: number
  rows?: number
}) {
  const isAr =
    typeof document !== 'undefined' &&
    (document.documentElement.dir === 'rtl' || document.documentElement.lang === 'ar')

  return (
    <tr>
      <td colSpan={cols} className='py-14 px-4 text-center'>
        <div className='inline-flex flex-col items-center justify-center gap-3'>
          <BrandLoader className='size-11' ring />
          <span className='text-xs font-bold text-muted-foreground'>
            {isAr ? 'جاري تحميل البيانات...' : 'Loading data...'}
          </span>
        </div>
      </td>
    </tr>
  )
}
