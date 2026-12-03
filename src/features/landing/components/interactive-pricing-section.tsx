import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  Coffee,
  Eye,
  Leaf,
  MessageCircle,
  Monitor,
  Receipt,
  RotateCcw,
  ScanLine,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react'

interface InteractivePricingSectionProps {
  isRtl: boolean
}

export function InteractivePricingSection({ isRtl }: InteractivePricingSectionProps) {
  const [revealed, setRevealed] = React.useState(false)
  const [dailyOrders, setDailyOrders] = React.useState(30)

  const monthlyOrders = dailyOrders * 30
  const greenScanMonthly = 500 + monthlyOrders
  const traditionalEstimate = Math.round(2400 + monthlyOrders * 1.45)
  const monthlySavings = Math.max(0, traditionalEstimate - greenScanMonthly)
  const savingsPct = Math.min(
    80,
    Math.max(30, Math.round((monthlySavings / traditionalEstimate) * 100))
  )
  const greenBarPct = Math.min(82, Math.max(22, Math.round((greenScanMonthly / traditionalEstimate) * 100)))
  const sliderPct = ((dailyOrders - 5) / (150 - 5)) * 100

  const includedStack = [
    { icon: Monitor, ar: 'POS على تابلت واحد', en: 'Tablet POS' },
    { icon: WifiOff, ar: 'يعمل أوفلاين', en: 'Offline POS' },
    { icon: Wifi, ar: 'ريسيت NFC', en: 'NFC Receipts', rotate: true },
    { icon: MessageCircle, ar: 'واتساب PDF', en: 'WhatsApp PDF' },
    { icon: ScanLine, ar: 'سكانر أسعار', en: 'Price Scanner' },
    { icon: Users, ar: 'عملاء CRM', en: 'Clients CRM' },
    { icon: Sparkles, ar: 'مساعد AI', en: 'AI Copilot' },
    { icon: Leaf, ar: 'صفر ورق', en: '100% Paperless' },
  ]

  return (
    <section
      id='pricing'
      className='bg-white py-24 sm:py-32 px-5 sm:px-8 border-t border-neutral-100'
    >
      <div className='mx-auto max-w-[1060px]'>
        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* STAGE 1: APPLE-LIGHT MYSTERY TAP-TO-REVEAL STAGE                  */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {!revealed ? (
          <button
            type='button'
            onClick={() => setRevealed(true)}
            className='group relative w-full rounded-[44px] bg-[#F5F5F7] hover:bg-[#F2F6F3] text-[#111111] p-8 sm:p-14 lg:p-18 border border-neutral-200/80 hover:border-[#00D632]/70 shadow-[0_24px_70px_-30px_rgba(16,24,16,0.12)] hover:shadow-[0_32px_80px_-28px_rgba(0,214,50,0.22)] transition-all duration-300 cursor-pointer text-center overflow-hidden active:scale-[0.995]'
          >
            {/* Subtle Ambient Light Orbs */}
            <div className='pointer-events-none absolute -top-32 start-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-[#00D632]/12 blur-[90px] group-hover:bg-[#00D632]/20 transition-colors duration-500' />

            <div className='relative z-10 max-w-2xl mx-auto space-y-8'>
              {/* Blurred Mystery Price Preview Pill */}
              <div className='inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white border border-neutral-200/90 shadow-xs'>
                <span className='size-2 rounded-full bg-[#00D632] animate-pulse' />
                <span className='text-xs font-bold text-neutral-500'>
                  {isRtl ? 'السعر الشهري الشامل' : 'All-in monthly price'}
                </span>
                <span
                  dir='ltr'
                  className='px-2.5 py-0.5 rounded-full bg-[#111111]/5 font-mono text-xs font-black tracking-widest text-[#111111] blur-[4px] group-hover:blur-[2px] transition-all select-none'
                  aria-hidden='true'
                >
                  500 LE
                </span>
              </div>

              {/* Clean Editorial Headline */}
              <div className='space-y-3.5'>
                <h2
                  className={`font-extrabold text-[#111111] ${
                    isRtl
                      ? 'text-4xl sm:text-5xl lg:text-[54px] leading-[1.18]'
                      : 'text-4xl sm:text-5xl lg:text-[56px] leading-[1.04] tracking-[-0.04em]'
                  }`}
                >
                  {isRtl ? (
                    <>
                      خمّن كده… كل ده
                      <span className='block text-[#00a827] mt-1.5'>مقابل كام في الشهر؟</span>
                    </>
                  ) : (
                    <>
                      Take a guess… all of this
                      <span className='block text-[#00a827] mt-1'>for how much per month?</span>
                    </>
                  )}
                </h2>

                <p className='text-sm sm:text-base text-neutral-500 max-w-lg mx-auto leading-relaxed'>
                  {isRtl
                    ? 'منظومة متجر كاملة بدل أجهزة وطابعات ورولات ورق — اضغط هنا وشوف السعر والحسبة بنفسك.'
                    : 'An entire paperless retail OS replacing registers, printers & paper rolls — tap anywhere to reveal the price.'}
                </p>
              </div>

              {/* Crisp Included Stack Strip */}
              <div className='flex flex-wrap items-center justify-center gap-2 max-w-xl mx-auto'>
                {includedStack.map((item, idx) => {
                  const Icon = item.icon
                  return (
                    <span
                      key={idx}
                      className='inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200/80 text-[11px] font-semibold text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                    >
                      <Icon
                        className={`size-3.5 text-[#00a827] shrink-0 ${item.rotate ? 'rotate-90' : ''}`}
                      />
                      <span>{isRtl ? item.ar : item.en}</span>
                    </span>
                  )
                })}
              </div>

              {/* Single Clean Tap-to-Reveal Pill */}
              <div className='pt-2 flex justify-center'>
                <span className='inline-flex items-center gap-2.5 h-13 px-8 rounded-full bg-[#111111] group-hover:bg-[#00D632] text-white group-hover:text-[#051207] text-sm font-bold shadow-[0_12px_30px_rgba(0,0,0,0.14)] group-hover:shadow-[0_14px_34px_rgba(0,214,50,0.3)] transition-all duration-300 group-hover:scale-[1.03]'>
                  <Eye className='size-4' />
                  <span>{isRtl ? 'اضغط لكشف السعر والحسبة' : 'Tap to reveal the price'}</span>
                  <ArrowRight className={`size-4 ${isRtl ? 'rotate-180' : ''}`} />
                </span>
              </div>
            </div>
          </button>
        ) : (
          /* ══════════════════════════════════════════════════════════════════ */
          /* STAGE 2: ULTRA-CLEAN 2-COLUMN EDITORIAL REVEAL + VISUAL MATH       */
          /* ══════════════════════════════════════════════════════════════════ */
          <div className='rounded-[44px] bg-white text-[#111111] p-6 sm:p-10 lg:p-12 border border-neutral-200/90 shadow-[0_32px_90px_-34px_rgba(16,24,16,0.14)] animate-in fade-in zoom-in-95 duration-300'>
            {/* Top Subtle Header Bar */}
            <div className='flex flex-wrap items-center justify-between gap-3 pb-7 border-b border-neutral-100'>
              <div className='inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#00D632]/12 text-[#008f20] text-xs font-bold'>
                <Sparkles className='size-3.5' />
                <span>
                  {isRtl
                    ? 'سعر واحد بسيط · كل المميزات مفتوحة بدون باقات معقدة'
                    : 'One simple model · Every feature included'}
                </span>
              </div>

              <button
                type='button'
                onClick={() => setRevealed(false)}
                className='inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200/70 text-xs font-semibold text-neutral-600 cursor-pointer transition-colors'
              >
                <RotateCcw className='size-3' />
                <span>{isRtl ? 'إخفاء' : 'Hide'}</span>
              </button>
            </div>

            {/* Clean 2-Column Split: Left = The Formula & Value | Right = Simple Visual Calculator */}
            <div className='grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-8 items-center'>
              {/* ── LEFT COLUMN (6 cols): Crisp Apple Price Lockup ── */}
              <div className='lg:col-span-6 space-y-7'>
                {/* Hero Price Lockup */}
                <div className='space-y-4'>
                  <div className='flex flex-wrap items-center gap-3'>
                    <div className='flex items-baseline gap-1.5' dir='ltr'>
                      <span className='text-6xl sm:text-7xl font-black tracking-[-0.04em] text-[#111111] tabular-nums'>
                        500
                      </span>
                      <span className='text-lg font-extrabold text-neutral-400'>
                        LE{isRtl ? ' / شهر' : ' / mo'}
                      </span>
                    </div>

                    <span
                      dir='ltr'
                      className='inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#00D632] text-[#051207] font-extrabold text-base sm:text-lg shadow-[0_10px_24px_rgba(0,214,50,0.28)]'
                    >
                      <span>+ 1 LE</span>
                      <span className='text-xs font-bold opacity-85'>
                        {isRtl ? '/ فاتورة' : '/ receipt'}
                      </span>
                    </span>
                  </div>

                  <p className='text-sm sm:text-[15px] text-neutral-500 leading-relaxed'>
                    {isRtl
                      ? 'اشتراك شهري ثابت 500 جنيه + جنيه واحد بس مقابل إصدار كل فاتورة — مفيش أي مصاريف مخفية.'
                      : 'Flat 500 LE/month plus just 1 LE per issued receipt — zero hardware lock-in, zero hidden fees.'}
                  </p>
                </div>

                {/* 2 Perspective Value Anchors (Makes the cost feel effortless) */}
                <div className='space-y-3'>
                  <div className='flex items-start gap-3.5 p-4 rounded-2xl bg-[#F8F9FA] border border-neutral-200/70'>
                    <div className='size-9 rounded-xl bg-white border border-neutral-200/80 text-[#00a827] flex items-center justify-center shrink-0 shadow-2xs'>
                      <Coffee className='size-4' />
                    </div>
                    <div className='space-y-0.5'>
                      <p className='text-xs sm:text-sm font-bold text-[#111111]'>
                        {isRtl ? '≈ 16 جنيه فقط في اليوم' : '≈ 16 LE per day flat'}
                      </p>
                      <p className='text-xs text-neutral-500 leading-relaxed'>
                        {isRtl
                          ? 'أقل من ثمن كوباية قهوة يومياً لسيستم POS أوفلاين + CRM + عروض + سكانر أسعار.'
                          : 'Less than a daily cup of coffee for offline POS, CRM, offers & live price scanning.'}
                      </p>
                    </div>
                  </div>

                  <div className='flex items-start gap-3.5 p-4 rounded-2xl bg-[#F8F9FA] border border-neutral-200/70'>
                    <div className='size-9 rounded-xl bg-white border border-neutral-200/80 text-[#00a827] flex items-center justify-center shrink-0 shadow-2xs'>
                      <Receipt className='size-4' />
                    </div>
                    <div className='space-y-0.5'>
                      <p className='text-xs sm:text-sm font-bold text-[#111111]'>
                        {isRtl ? 'جنيه واحد بس لما تبيع فعلاً' : 'Pay 1 LE only when you sell'}
                      </p>
                      <p className='text-xs text-neutral-500 leading-relaxed'>
                        {isRtl
                          ? 'شامل ريسيت NFC وفاتورة واتساب PDF — وتوفر ثمن الطابعة الحرارية ورولات الورق للأبد.'
                          : 'Includes NFC tap + WhatsApp PDF receipt — and eliminates thermal printers & paper rolls.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Unified CTA + Micro Trust */}
                <div className='space-y-3 pt-1'>
                  <Link
                    to='/sign-up'
                    className='w-full sm:w-auto inline-flex items-center justify-center gap-2.5 h-13 px-9 rounded-full bg-[#111111] hover:bg-neutral-800 text-white text-sm font-bold shadow-[0_12px_28px_rgba(0,0,0,0.14)] transition-all active:scale-95'
                  >
                    <span>{isRtl ? 'ابدأ تجربة ديمو مجانية' : 'Start Free Demo'}</span>
                    <ArrowRight className={`size-4 text-[#00D632] ${isRtl ? 'rotate-180' : ''}`} />
                  </Link>

                  <div className='flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-neutral-500'>
                    {[
                      isRtl ? 'ديمو كامل 24 ساعة مجاناً' : '24h full demo free',
                      isRtl ? 'بدون مصاريف تأسيس' : 'No setup fees',
                      isRtl ? 'إلغاء في أي وقت' : 'Cancel anytime',
                    ].map((pt, i) => (
                      <span key={i} className='inline-flex items-center gap-1'>
                        <Check className='size-3 text-[#00a827] stroke-[3]' />
                        <span>{pt}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* ── RIGHT COLUMN (6 cols): Clean Visual Cost Calculator ── */}
              <div className='lg:col-span-6 rounded-[32px] bg-[#F5F5F7] border border-neutral-200/80 p-6 sm:p-8 space-y-6'>
                {/* Slider Header */}
                <div className='flex items-center justify-between gap-3'>
                  <span className='text-xs sm:text-sm font-bold text-[#111111]'>
                    {isRtl ? 'متوسط فواتيرك اليومية' : 'Your average daily orders'}
                  </span>
                  <span
                    dir='ltr'
                    className='px-3.5 py-1 rounded-full bg-white border border-neutral-200/90 text-xs font-extrabold text-[#111111] tabular-nums shadow-2xs'
                  >
                    {dailyOrders} {isRtl ? 'فاتورة / يوم' : 'orders / day'}
                  </span>
                </div>

                {/* Custom Sleek Range Slider */}
                <div className='space-y-2.5'>
                  <div className='relative flex items-center'>
                    <div className='w-full h-2 rounded-full bg-neutral-200/90 overflow-hidden'>
                      <div
                        className='h-full rounded-full bg-[#00D632] transition-all duration-150'
                        style={{ width: `${sliderPct}%` }}
                      />
                    </div>
                    <input
                      type='range'
                      min={5}
                      max={150}
                      step={5}
                      value={dailyOrders}
                      onChange={(e) => setDailyOrders(Number(e.target.value))}
                      aria-label={isRtl ? 'عدد الفواتير اليومية' : 'Daily orders'}
                      className='absolute inset-0 w-full h-full opacity-0 cursor-pointer'
                    />
                    <div
                      className='pointer-events-none absolute top-1/2 -translate-y-1/2 size-5 rounded-full bg-[#111111] border-[3px] border-[#00D632] shadow-md transition-all duration-150'
                      style={{
                        [isRtl ? 'right' : 'left']: `calc(${sliderPct}% - 10px)`,
                      }}
                    />
                  </div>

                  <div className='flex items-center justify-between text-[11px] font-medium text-neutral-400'>
                    <span>{isRtl ? 'متجر صغير (5/يوم)' : 'Boutique (5/day)'}</span>
                    <span>{isRtl ? 'متجر نشط (75/يوم)' : 'Busy store (75/day)'}</span>
                    <span>{isRtl ? 'سوبر ماركت (150/يوم)' : 'Market (150/day)'}</span>
                  </div>
                </div>

                {/* Clean Result Card */}
                <div className='rounded-2xl bg-white border border-neutral-200/80 p-5 space-y-4 shadow-2xs'>
                  <div className='flex items-baseline justify-between gap-3'>
                    <div>
                      <p className='text-xs font-semibold text-neutral-500'>
                        {isRtl ? 'إجمالي تكلفتك الشهرية' : 'Your estimated monthly total'}
                      </p>
                      <p dir='ltr' className='text-[11px] font-mono text-neutral-400 mt-0.5'>
                        500 LE + ({monthlyOrders.toLocaleString()} × 1 LE)
                      </p>
                    </div>
                    <div dir='ltr' className='text-end'>
                      <span className='text-3xl sm:text-4xl font-black tracking-tight text-[#111111] tabular-nums'>
                        {greenScanMonthly.toLocaleString()}
                      </span>
                      <span className='text-sm font-extrabold text-[#00a827] ms-1'>LE</span>
                    </div>
                  </div>

                  {/* Clean 2-Bar Visual Comparison vs Traditional Paper POS */}
                  <div className='pt-4 border-t border-neutral-100 space-y-3'>
                    {/* Traditional Paper POS Bar */}
                    <div className='space-y-1'>
                      <div className='flex items-center justify-between text-[11px]'>
                        <span className='font-medium text-neutral-400'>
                          {isRtl
                            ? 'كاشير تقليدي + ورق حراري + ستيكرز'
                            : 'Traditional POS + thermal paper + tags'}
                        </span>
                        <span dir='ltr' className='font-mono font-bold text-neutral-400 line-through'>
                          ~{traditionalEstimate.toLocaleString()} LE
                        </span>
                      </div>
                      <div className='h-2 rounded-full bg-neutral-100 overflow-hidden'>
                        <div className='h-full w-full rounded-full bg-neutral-300' />
                      </div>
                    </div>

                    {/* Green Scan Bar */}
                    <div className='space-y-1'>
                      <div className='flex items-center justify-between text-[11px]'>
                        <span className='font-bold text-[#111111]'>
                          {isRtl ? 'Green Scan (بدون ورق 100%)' : 'Green Scan (100% Paperless)'}
                        </span>
                        <span className='px-2 py-0.5 rounded-full bg-[#00D632]/15 text-[#008f20] font-extrabold'>
                          {isRtl ? `توفير ~${savingsPct}%` : `Save ~${savingsPct}%`}
                        </span>
                      </div>
                      <div className='h-2.5 rounded-full bg-neutral-100 overflow-hidden'>
                        <div
                          className='h-full rounded-full bg-[#00D632] transition-all duration-300'
                          style={{ width: `${greenBarPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
