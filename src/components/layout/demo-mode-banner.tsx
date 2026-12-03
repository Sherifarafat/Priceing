import * as React from 'react'
import { Clock, HardDrive, KeyRound, LogOut, Monitor } from 'lucide-react'
import { toast } from 'sonner'
import { useDirection } from '@/context/direction-provider'
import {
  clearLocalDemoSession,
  getLocalDemoRemainingMs,
  getLocalDemoState,
  isLocalDemoActive,
  isLocalDemoExpired,
} from '@/lib/local-demo-sandbox'

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

interface DemoModeBannerProps {
  compact?: boolean
}

export function DemoModeBanner({ compact = false }: DemoModeBannerProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const [active, setActive] = React.useState(() => isLocalDemoActive())
  const [remainingMs, setRemainingMs] = React.useState(() => getLocalDemoRemainingMs())
  const [merchantId, setMerchantId] = React.useState(() => getLocalDemoState()?.merchantId || '')

  React.useEffect(() => {
    const check = () => {
      if (isLocalDemoExpired()) {
        clearLocalDemoSession()
        setActive(false)
        toast.info(
          isAr
            ? 'انتهت مدة تجربة الديمو (24 ساعة). يمكنك بدء تجربة جديدة أو التواصل معنا.'
            : 'Your 24-hour Free Demo session has ended. Start a fresh demo anytime.'
        )
        window.location.href = '/sign-up?demoExpired=1'
        return
      }
      const isLive = isLocalDemoActive()
      setActive(isLive)
      if (isLive) {
        setRemainingMs(getLocalDemoRemainingMs())
        setMerchantId(getLocalDemoState()?.merchantId || '')
      }
    }

    check()
    const timer = window.setInterval(check, 1000)
    return () => window.clearInterval(timer)
  }, [isAr])

  if (!active) return null

  const handleOpenPos = () => {
    if (!merchantId) return
    window.open(`/pos?merchantId=${encodeURIComponent(merchantId)}`, '_blank', 'noopener,noreferrer')
  }

  const handleExitDemo = () => {
    clearLocalDemoSession()
    toast.success(isAr ? 'تم إنهاء جلسة الديمو المحلية.' : 'Local demo session ended.')
    window.location.href = '/'
  }

  return (
    <div
      dir={dir}
      className='w-full bg-[#09120B] text-white border-b border-[#00D632]/25 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs z-40 shrink-0'
    >
      <div className='flex flex-wrap items-center gap-2 sm:gap-3'>
        <span className='inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#00D632]/15 border border-[#00D632]/35 text-[#00D632] font-bold'>
          <span className='size-1.5 rounded-full bg-[#00D632] animate-pulse' />
          <span>{isAr ? 'تجربة ديمو مجانية (24 ساعة)' : 'Free 24h Demo'}</span>
        </span>

        <span className='inline-flex items-center gap-1 text-neutral-300 font-medium'>
          <HardDrive className='size-3.5 text-[#00D632] shrink-0' />
          <span>
            {isAr
              ? 'كل بياناتك محفوظة محلياً على جهازك فقط'
              : 'All changes saved locally on your device only'}
          </span>
        </span>

        <span
          dir='ltr'
          className='inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 text-white font-mono font-bold tabular-nums'
        >
          <Clock className='size-3 text-[#00D632]' />
          <span>{formatCountdown(remainingMs)}</span>
        </span>

        <span
          dir='ltr'
          className='hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 text-neutral-200 font-mono font-semibold'
        >
          <KeyRound className='size-3 text-[#00D632]' />
          <span>POS PIN: 1234</span>
        </span>
      </div>

      <div className='flex items-center gap-2'>
        {!compact && merchantId && (
          <button
            type='button'
            onClick={handleOpenPos}
            className='inline-flex items-center gap-1.5 h-7 px-3 rounded-lg bg-[#00D632] hover:bg-[#19e848] text-[#051207] font-extrabold transition-colors cursor-pointer'
          >
            <Monitor className='size-3.5' />
            <span>{isAr ? 'فتح كاشير POS' : 'Open POS'}</span>
          </button>
        )}

        <button
          type='button'
          onClick={handleExitDemo}
          className='inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 font-semibold transition-colors cursor-pointer'
        >
          <LogOut className='size-3' />
          <span>{isAr ? 'إنهاء الديمو' : 'Exit Demo'}</span>
        </button>
      </div>
    </div>
  )
}
