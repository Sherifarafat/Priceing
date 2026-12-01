import * as React from 'react'
import { ArrowLeft, ArrowRight, Calendar as CalendarIcon, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export interface DateRangeValue {
  from: Date | null
  to: Date | null
}

interface LimeDateRangePickerProps {
  value: DateRangeValue
  onChange: (next: DateRangeValue) => void
  className?: string
}

const WEEKDAYS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const WEEKDAYS_AR = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function isSameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatShortDate(d: Date | null, isAr: boolean): string {
  if (!d) return '—'
  return d.toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function buildMonthGrid(year: number, month: number): Array<{ date: Date; outside: boolean }> {
  const firstDayOfMonth = new Date(year, month, 1)
  const startWeekday = firstDayOfMonth.getDay() // 0 = Sun ... 6 = Sat
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const prevMonthDays = new Date(year, month, 0).getDate()

  const cells: Array<{ date: Date; outside: boolean }> = []

  for (let i = startWeekday - 1; i >= 0; i--) {
    cells.push({
      date: new Date(year, month - 1, prevMonthDays - i),
      outside: true,
    })
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      date: new Date(year, month, day),
      outside: false,
    })
  }

  const targetLen = cells.length > 35 ? 42 : 35
  let nextDay = 1
  while (cells.length < targetLen) {
    cells.push({
      date: new Date(year, month + 1, nextDay++),
      outside: true,
    })
  }

  return cells
}

export function LimeDateRangePicker({
  value,
  onChange,
  className,
}: LimeDateRangePickerProps) {
  const { isAr, dir, t } = useLang()
  const [open, setOpen] = React.useState(false)
  const [pickingBound, setPickingBound] = React.useState<'from' | 'to'>('from')
  const [hoverDate, setHoverDate] = React.useState<Date | null>(null)

  const initialAnchor = value.from || value.to || new Date()
  const [viewYear, setViewYear] = React.useState(initialAnchor.getFullYear())
  const [viewMonth, setViewMonth] = React.useState(initialAnchor.getMonth())

  const today = React.useMemo(() => startOfDay(new Date()), [])
  const cells = React.useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])

  const monthLabel = React.useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1)
    return d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
      month: 'long',
      year: 'numeric',
    })
  }, [viewYear, viewMonth, isAr])

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleSelectDay = (rawDate: Date) => {
    const clicked = startOfDay(rawDate)

    if (clicked.getMonth() !== viewMonth || clicked.getFullYear() !== viewYear) {
      setViewYear(clicked.getFullYear())
      setViewMonth(clicked.getMonth())
    }

    if (pickingBound === 'to' && value.from) {
      const fromDay = startOfDay(value.from)
      if (clicked.getTime() < fromDay.getTime()) {
        onChange({ from: clicked, to: fromDay })
      } else {
        onChange({ from: fromDay, to: clicked })
      }
      setPickingBound('from')
      return
    }

    if (!value.from || (value.from && value.to && !isSameDay(value.from, value.to))) {
      onChange({ from: clicked, to: null })
      setPickingBound('to')
    } else {
      const fromDay = startOfDay(value.from)
      if (clicked.getTime() < fromDay.getTime()) {
        onChange({ from: clicked, to: fromDay })
      } else {
        onChange({ from: fromDay, to: clicked })
      }
      setPickingBound('from')
    }
  }

  const applyPreset = (preset: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'clear') => {
    const now = startOfDay(new Date())
    if (preset === 'clear') {
      onChange({ from: null, to: null })
      setPickingBound('from')
      return
    }
    if (preset === 'today') {
      onChange({ from: now, to: now })
      setViewYear(now.getFullYear())
      setViewMonth(now.getMonth())
      setPickingBound('from')
      return
    }
    if (preset === 'yesterday') {
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
      onChange({ from: y, to: y })
      setViewYear(y.getFullYear())
      setViewMonth(y.getMonth())
      setPickingBound('from')
      return
    }
    if (preset === 'last7') {
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
      onChange({ from, to: now })
      setViewYear(now.getFullYear())
      setViewMonth(now.getMonth())
      setPickingBound('from')
      return
    }
    if (preset === 'thisMonth') {
      const from = new Date(now.getFullYear(), now.getMonth(), 1)
      onChange({ from, to: now })
      setViewYear(now.getFullYear())
      setViewMonth(now.getMonth())
      setPickingBound('from')
    }
  }

  const hasRange = Boolean(value.from || value.to)

  const previewEnd = value.to || (pickingBound === 'to' && value.from ? hoverDate : null)
  const rangeStartTs = value.from
    ? Math.min(startOfDay(value.from).getTime(), previewEnd ? startOfDay(previewEnd).getTime() : Infinity)
    : null
  const rangeEndTs =
    value.from && previewEnd
      ? Math.max(startOfDay(value.from).getTime(), startOfDay(previewEnd).getTime())
      : rangeStartTs

  const triggerLabel = React.useMemo(() => {
    if (!value.from && !value.to) {
      return t('التاريخ (من ← إلى)', 'Date Range (From → To)')
    }
    if (value.from && (!value.to || isSameDay(value.from, value.to))) {
      return formatShortDate(value.from, isAr)
    }
    return `${formatShortDate(value.from, isAr)} → ${formatShortDate(value.to, isAr)}`
  }, [value.from, value.to, isAr, t])

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent dark:bg-input/30 px-3 text-xs shadow-2xs transition-colors hover:bg-muted/40 cursor-pointer',
          hasRange && 'border-[#3EEA85]/70 bg-[#3EEA85]/10 dark:bg-[#3EEA85]/10 font-semibold',
          className
        )}
      >
        <span className='flex items-center gap-2 min-w-0 truncate'>
          <CalendarIcon className={cn('size-3.5 shrink-0', hasRange ? 'text-[#00c832] dark:text-[#3EEA85]' : 'text-muted-foreground')} />
          <span className={cn('truncate', !hasRange && 'text-muted-foreground')}>
            {triggerLabel}
          </span>
        </span>
        {hasRange && (
          <span
            role='button'
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onChange({ from: null, to: null })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation()
                onChange({ from: null, to: null })
              }
            }}
            className='size-4 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0'
            title={t('مسح التاريخ', 'Clear date')}
          >
            <X className='size-3' />
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          dir='ltr'
          showCloseButton={false}
          className='sm:max-w-[380px] p-0 border border-white/10 rounded-[28px] bg-[#111213] text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden'
        >
          <DialogTitle className='sr-only'>
            {t('اختيار التاريخ من وإلى', 'Select Date Range')}
          </DialogTitle>

          <div className='p-6 select-none'>
            {/* From / To Selection Pills */}
            <div dir={dir} className='grid grid-cols-2 gap-2.5 mb-5'>
              <button
                type='button'
                onClick={() => setPickingBound('from')}
                className={cn(
                  'rounded-2xl px-3.5 py-2.5 text-start border transition-all cursor-pointer',
                  pickingBound === 'from'
                    ? 'border-[#3EEA85] bg-[#3EEA85]/12'
                    : 'border-white/10 bg-[#1B1C1E] hover:border-white/20'
                )}
              >
                <span className='block text-[10px] font-bold uppercase tracking-wider text-white/50'>
                  {t('من تاريخ', 'From')}
                </span>
                <span className='block text-xs font-extrabold text-white mt-0.5 truncate'>
                  {value.from ? formatShortDate(value.from, isAr) : t('اختر البداية', 'Select start')}
                </span>
              </button>

              <button
                type='button'
                onClick={() => setPickingBound('to')}
                className={cn(
                  'rounded-2xl px-3.5 py-2.5 text-start border transition-all cursor-pointer',
                  pickingBound === 'to'
                    ? 'border-[#3EEA85] bg-[#3EEA85]/12'
                    : 'border-white/10 bg-[#1B1C1E] hover:border-white/20'
                )}
              >
                <span className='block text-[10px] font-bold uppercase tracking-wider text-white/50'>
                  {t('إلى تاريخ', 'To')}
                </span>
                <span className='block text-xs font-extrabold text-white mt-0.5 truncate'>
                  {value.to
                    ? formatShortDate(value.to, isAr)
                    : value.from
                      ? formatShortDate(value.from, isAr)
                      : t('اختر النهاية', 'Select end')}
                </span>
              </button>
            </div>

            {/* Month Header with Circular Arrow Buttons */}
            <div className='flex items-center justify-between mb-5 px-0.5'>
              <button
                type='button'
                onClick={goPrevMonth}
                className='size-10 rounded-full bg-[#222325] hover:bg-[#2F3134] text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95'
                title={t('الشهر السابق', 'Previous Month')}
              >
                <ArrowLeft className='size-4' />
              </button>

              <span className='text-base font-bold tracking-tight text-white'>
                {monthLabel}
              </span>

              <button
                type='button'
                onClick={goNextMonth}
                className='size-10 rounded-full bg-[#222325] hover:bg-[#2F3134] text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95'
                title={t('الشهر التالي', 'Next Month')}
              >
                <ArrowRight className='size-4' />
              </button>
            </div>

            {/* Single-Letter Weekday Headers */}
            <div className='grid grid-cols-7 mb-2'>
              {(isAr ? WEEKDAYS_AR : WEEKDAYS_EN).map((wd, i) => (
                <div
                  key={i}
                  className='h-8 flex items-center justify-center text-xs font-bold text-white/90'
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Calendar Days Grid (Brand Green #3EEA85 Circles) */}
            <div className='grid grid-cols-7 gap-y-1.5'>
              {cells.map(({ date, outside }, idx) => {
                const dayTs = startOfDay(date).getTime()
                const isStart = value.from ? isSameDay(date, value.from) : false
                const isEnd = value.to ? isSameDay(date, value.to) : false
                const isSelectedEndpoint = isStart || isEnd
                const isInRange =
                  rangeStartTs !== null &&
                  rangeEndTs !== null &&
                  dayTs > rangeStartTs &&
                  dayTs < rangeEndTs
                const isRangeSpanning =
                  rangeStartTs !== null && rangeEndTs !== null && rangeEndTs > rangeStartTs
                const isToday = isSameDay(date, today)

                return (
                  <div
                    key={idx}
                    className={cn(
                      'relative h-10 flex items-center justify-center',
                      isInRange && 'bg-[#3EEA85]/18',
                      isRangeSpanning &&
                        dayTs === rangeStartTs &&
                        'bg-gradient-to-r from-transparent via-[#3EEA85]/18 to-[#3EEA85]/18 rounded-l-full',
                      isRangeSpanning &&
                        dayTs === rangeEndTs &&
                        'bg-gradient-to-l from-transparent via-[#3EEA85]/18 to-[#3EEA85]/18 rounded-r-full'
                    )}
                  >
                    <button
                      type='button'
                      onClick={() => handleSelectDay(date)}
                      onMouseEnter={() => setHoverDate(date)}
                      onMouseLeave={() => setHoverDate(null)}
                      className={cn(
                        'size-9 rounded-full flex items-center justify-center text-[13px] font-semibold transition-all cursor-pointer',
                        isSelectedEndpoint
                          ? 'bg-[#3EEA85] text-black font-black shadow-[0_0_20px_rgba(62,234,133,0.45)] scale-105'
                          : isInRange
                            ? 'text-[#b8ffd4] font-bold hover:bg-[#3EEA85]/35'
                            : outside
                              ? 'text-white/25 hover:text-white/60 hover:bg-white/5'
                              : 'text-white hover:bg-white/10',
                        isToday && !isSelectedEndpoint && 'ring-1 ring-white/35'
                      )}
                    >
                      {date.getDate()}
                    </button>
                  </div>
                )
              })}
            </div>

            {/* Quick Presets */}
            <div dir={dir} className='mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-1.5'>
              <button
                type='button'
                onClick={() => applyPreset('today')}
                className='px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#222325] hover:bg-[#3EEA85] hover:text-black text-white/85 transition-colors cursor-pointer'
              >
                {t('اليوم', 'Today')}
              </button>
              <button
                type='button'
                onClick={() => applyPreset('yesterday')}
                className='px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#222325] hover:bg-[#3EEA85] hover:text-black text-white/85 transition-colors cursor-pointer'
              >
                {t('أمس', 'Yesterday')}
              </button>
              <button
                type='button'
                onClick={() => applyPreset('last7')}
                className='px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#222325] hover:bg-[#3EEA85] hover:text-black text-white/85 transition-colors cursor-pointer'
              >
                {t('آخر 7 أيام', 'Last 7d')}
              </button>
              <button
                type='button'
                onClick={() => applyPreset('thisMonth')}
                className='px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#222325] hover:bg-[#3EEA85] hover:text-black text-white/85 transition-colors cursor-pointer'
              >
                {t('هذا الشهر', 'This Month')}
              </button>
            </div>

            {/* Bottom Actions */}
            <div dir={dir} className='mt-4 flex items-center gap-2.5'>
              {hasRange && (
                <button
                  type='button'
                  onClick={() => applyPreset('clear')}
                  className='h-10 px-4 rounded-xl bg-[#222325] hover:bg-[#2F3134] text-white/80 text-xs font-bold cursor-pointer transition-colors'
                >
                  {t('مسح', 'Clear')}
                </button>
              )}
              <button
                type='button'
                onClick={() => setOpen(false)}
                className='flex-1 h-10 rounded-xl bg-[#3EEA85] hover:bg-[#32d876] text-black font-black text-xs cursor-pointer transition-colors'
              >
                {t('تطبيق', 'Apply')}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
