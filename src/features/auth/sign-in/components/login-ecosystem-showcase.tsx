import * as React from 'react'
import {
  Wifi,
  MessageCircle,
  Monitor,
  ScanLine,
  Sparkles,
  Check,
  CheckCheck,
  FileText,
  WifiOff,
  CreditCard,
  Zap,
  Users,
  TrendingUp,
  Leaf,
  Download,
} from 'lucide-react'

interface LoginEcosystemShowcaseProps {
  isAr: boolean
}

type SlideKey = 'paperless' | 'pos' | 'scanner' | 'dashboard'

interface SlideMeta {
  key: SlideKey
  icon: React.ComponentType<{ className?: string }>
  tabEn: string
  tabAr: string
  badgeEn: string
  badgeAr: string
  titleEn: string
  titleAr: string
  subEn: string
  subAr: string
  chipsEn: string[]
  chipsAr: string[]
}

const SLIDES: SlideMeta[] = [
  {
    key: 'paperless',
    icon: Wifi,
    tabEn: 'NFC & WhatsApp',
    tabAr: 'NFC وواتساب',
    badgeEn: '100% Paperless Receipts',
    badgeAr: 'فواتير 100% بدون ورق',
    titleEn: 'Zero paper. Instant NFC & WhatsApp receipts.',
    titleAr: 'صفر ورق. ريسيت NFC وواتساب في ثانية.',
    subEn:
      'Ditch thermal printers forever. Customers tap NFC or receive a branded PDF receipt straight on WhatsApp.',
    subAr:
      'وداعاً لطابعات الورق الحراري. العميل يستلم فاتورته بلمسة NFC أو PDF تلقائي على واتساب.',
    chipsEn: ['No thermal rolls', 'NFC 1-tap', 'Auto WhatsApp PDF'],
    chipsAr: ['بدون ورق حراري', 'لمسة NFC', 'واتساب PDF تلقائي'],
  },
  {
    key: 'pos',
    icon: Monitor,
    tabEn: 'Offline POS',
    tabAr: 'POS أوفلاين',
    badgeEn: 'Offline-First Terminal',
    badgeAr: 'نقطة بيع تعمل أوفلاين',
    titleEn: 'Keep selling even when Wi-Fi drops.',
    titleAr: 'بيع مستمر حتى لو الإنترنت فصل.',
    subEn:
      'Cash, Card, InstaPay & Split payments with Cashier PINs, Held Orders, Returns & auto cloud sync.',
    subAr:
      'دفع كاش وكارد وإنستاباي ودفع مقسّم مع PIN لكل كاشير ومرتجعات ومزامنة سحابية تلقائية.',
    chipsEn: ['Offline Queue', 'InstaPay & Split', 'Cashier PIN'],
    chipsAr: ['مزامنة أوفلاين', 'إنستاباي ومقسّم', 'PIN للكاشير'],
  },
  {
    key: 'scanner',
    icon: ScanLine,
    tabEn: 'Self-Scan',
    tabAr: 'سكانر السعر',
    badgeEn: 'Zero Shelf Stickers',
    badgeAr: 'بدون ستيكر أسعار',
    titleEn: 'Live prices & offers in a 0.1s camera scan.',
    titleAr: 'الأسعار والعروض الحية في 0.1 ثانية.',
    subEn:
      'Shoppers scan your store QR in their browser — no app download needed — with live discounts & basket total.',
    subAr:
      'العميل يمسح QR المتجر من متصفح موبايله بدون تطبيق، ويعرف السعر والخصم وإجمالي سلته فوراً.',
    chipsEn: ['No app needed', 'Auto Offers', 'Live Cart'],
    chipsAr: ['بدون تطبيق', 'عروض تلقائية', 'سلة تسوق حية'],
  },
  {
    key: 'dashboard',
    icon: Sparkles,
    tabEn: 'CRM & AI',
    tabAr: 'CRM وذكاء AI',
    badgeEn: 'All-in-One Store OS',
    badgeAr: 'تحكم شامل بالمتجر',
    titleEn: 'Multi-branch control, CRM & AI Copilot.',
    titleAr: 'إدارة الفروع، العملاء والمساعد الذكي.',
    subEn:
      'Track live stock, customer profiles, staff permissions, custom fees, and ask AI about your daily sales.',
    subAr:
      'تابع المخزون، سجل العملاء، صلاحيات الموظفين، الرسوم والضرائب، واسأل الـ AI عن مبيعاتك لحظياً.',
    chipsEn: ['Clients CRM', 'Live Inventory', 'AI Copilot'],
    chipsAr: ['سجل العملاء', 'مخزون لحظي', 'مساعد AI'],
  },
]

const SLIDE_INTERVAL_MS = 4800

export function LoginEcosystemShowcase({ isAr }: LoginEcosystemShowcaseProps) {
  const [activeIdx, setActiveIdx] = React.useState(0)
  const [isPaused, setIsPaused] = React.useState(false)

  React.useEffect(() => {
    if (isPaused) return
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SLIDES.length)
    }, SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [isPaused])

  const slide = SLIDES[activeIdx]
  const SlideIcon = slide.icon

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className='relative rounded-[1.75rem] bg-[#080C09] text-white p-6 sm:p-7 flex flex-col justify-between overflow-hidden min-h-[540px] max-lg:hidden border border-white/10 select-none'
    >
      <style>{`
        @keyframes loginNfcWave {
          0%   { transform: scale(0.75); opacity: 0.75; }
          100% { transform: scale(1.75); opacity: 0; }
        }
        @keyframes loginScanLine {
          0%, 100% { top: 10%; }
          50%      { top: 82%; }
        }
        @keyframes loginCardFloat {
          0%, 100% { transform: translateY(0px); }
          50%      { transform: translateY(-4px); }
        }
      `}</style>

      {/* Ambient Volt-Green Glow Orbs */}
      <div className='pointer-events-none absolute -top-24 -end-20 size-72 rounded-full bg-[#00D632]/20 blur-[90px]' />
      <div className='pointer-events-none absolute -bottom-24 -start-16 size-64 rounded-full bg-[#00D632]/15 blur-[80px]' />

      {/* Subtle Micro Grid Texture */}
      <div
        className='pointer-events-none absolute inset-0 opacity-[0.07]'
        style={{
          backgroundImage: 'radial-gradient(#00D632 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* ── Top Feature Switcher Tabs ── */}
      <div className='relative z-10 space-y-3'>
        <div className='flex items-center justify-between gap-2'>
          <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00D632]/15 border border-[#00D632]/30 text-[#3EEA85] text-[10.5px] font-bold tracking-wide'>
            <SlideIcon className='size-3' />
            <span>{isAr ? slide.badgeAr : slide.badgeEn}</span>
          </span>

          <span className='inline-flex items-center gap-1 text-[10px] font-bold text-white/55 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full'>
            <Leaf className='size-3 text-[#00D632]' />
            <span>{isAr ? 'صفر ورق' : 'Zero Paper'}</span>
          </span>
        </div>

        {/* 4 Interactive Feature Pills */}
        <div className='grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-white/[0.04] border border-white/10'>
          {SLIDES.map((s, idx) => {
            const Icon = s.icon
            const active = idx === activeIdx
            return (
              <button
                key={s.key}
                type='button'
                onClick={() => setActiveIdx(idx)}
                className={`py-2 px-1.5 rounded-xl text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#00D632] text-[#061006] shadow-md'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className='size-3.5 shrink-0' />
                <span className='truncate max-w-full'>{isAr ? s.tabAr : s.tabEn}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Center Interactive Feature Stage ── */}
      <div className='relative z-10 my-5 flex-1 flex items-center justify-center'>
        {/* SLIDE 1: Paperless NFC + WhatsApp PDF */}
        {slide.key === 'paperless' && (
          <div
            key='paperless'
            className='w-full max-w-[330px] space-y-3 animate-in fade-in zoom-in-95 duration-300'
          >
            {/* NFC Tap Card */}
            <div
              className='rounded-[24px] bg-gradient-to-br from-[#141A15] to-[#0D110E] border border-white/12 p-4 shadow-2xl space-y-3'
              style={{ animation: 'loginCardFloat 4s ease-in-out infinite' }}
            >
              <div className='flex items-center justify-between gap-2'>
                <div className='flex items-center gap-2.5'>
                  <div className='relative size-10 rounded-2xl bg-[#00D632] text-[#061006] flex items-center justify-center shrink-0'>
                    <span
                      className='absolute inset-0 rounded-2xl border-2 border-[#00D632]'
                      style={{ animation: 'loginNfcWave 1.8s cubic-bezier(0.22,1,0.36,1) infinite' }}
                    />
                    <Wifi className='size-5 rotate-90 relative z-10' />
                  </div>
                  <div>
                    <p className='text-xs font-extrabold text-white'>
                      {isAr ? 'ريسيت NFC بلمسة واحدة' : '1-Tap NFC Receipt'}
                    </p>
                    <p className='text-[10px] text-[#3EEA85] font-semibold'>
                      {isAr ? 'فتح تلقائي بدون تطبيق' : 'Opens instantly · No app'}
                    </p>
                  </div>
                </div>
                <span
                  dir='ltr'
                  className='px-2 py-0.5 rounded-full bg-white/10 font-mono text-[10px] font-bold text-white/90'
                >
                  #INV-0084
                </span>
              </div>

              {/* Mini Digital Receipt Strip */}
              <div className='rounded-2xl bg-white text-[#101410] p-3 flex items-center justify-between gap-2'>
                <div className='min-w-0'>
                  <p className='text-[10px] font-bold text-neutral-500'>
                    {isAr ? 'الإجمالي المدفوع (بدون ورق)' : 'Digital Total (Paperless)'}
                  </p>
                  <p dir='ltr' className='text-lg font-mono font-black text-[#101410] leading-tight'>
                    345.00 <span className='text-xs font-bold text-neutral-500'>LE</span>
                  </p>
                </div>
                <span className='inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#00D632] text-[#061006] text-[10px] font-black shrink-0'>
                  <Download className='size-3' />
                  <span>PDF</span>
                </span>
              </div>
            </div>

            {/* WhatsApp Auto-PDF Toast Card */}
            <div className='rounded-2xl bg-[#0D2315] border border-[#00D632]/30 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-lg'>
              <div className='flex items-center gap-2.5 min-w-0'>
                <div className='size-8 rounded-full bg-[#25D366]/20 text-[#25D366] flex items-center justify-center shrink-0'>
                  <MessageCircle className='size-4' />
                </div>
                <div className='min-w-0'>
                  <p className='text-[11px] font-bold text-white truncate'>
                    {isAr ? 'تم إرسال الفاتورة PDF على واتساب' : 'WhatsApp PDF Receipt Sent'}
                  </p>
                  <p className='text-[10px] text-white/60 font-mono truncate' dir='ltr'>
                    INV-2026-0084.pdf · +20 10•••4821
                  </p>
                </div>
              </div>
              <CheckCheck className='size-4 text-[#38BDF8] shrink-0' />
            </div>
          </div>
        )}

        {/* SLIDE 2: Offline-First Smart POS */}
        {slide.key === 'pos' && (
          <div
            key='pos'
            className='w-full max-w-[330px] rounded-[24px] bg-gradient-to-br from-[#141A15] to-[#0D110E] border border-white/12 p-4 shadow-2xl space-y-3 animate-in fade-in zoom-in-95 duration-300'
          >
            <div className='flex items-center justify-between'>
              <span className='inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#00D632]/15 text-[#3EEA85]'>
                <WifiOff className='size-3' />
                <span>{isAr ? 'يعمل أوفلاين 100%' : '100% Offline Ready'}</span>
              </span>
              <span className='text-[10px] font-mono text-white/60'>
                {isAr ? 'كاشير PIN ••••' : 'Cashier PIN ••••'}
              </span>
            </div>

            {/* Split Payment Hero Green Card */}
            <div className='rounded-2xl bg-[#00D632] text-[#061006] p-4 flex items-center justify-between'>
              <div>
                <p className='text-[10px] font-extrabold uppercase tracking-wider opacity-75'>
                  {isAr ? 'المبلغ المستحق' : 'Amount Due'}
                </p>
                <p dir='ltr' className='text-3xl font-mono font-black tracking-tight leading-none mt-1'>
                  420.00 <span className='text-sm font-bold'>LE</span>
                </p>
              </div>
              <div className='size-10 rounded-full bg-[#061006] text-[#00D632] flex items-center justify-center'>
                <Check className='size-5 stroke-[3]' />
              </div>
            </div>

            {/* Multi-Payment Chips */}
            <div className='grid grid-cols-3 gap-1.5'>
              {[
                { label: isAr ? 'كاش' : 'Cash', sub: '200 LE', icon: FileText },
                { label: isAr ? 'إنستاباي' : 'InstaPay', sub: '220 LE', icon: Zap },
                { label: isAr ? 'كارد' : 'Card', sub: isAr ? 'مقسّم' : 'Split', icon: CreditCard },
              ].map((m, i) => {
                const MIcon = m.icon
                return (
                  <div
                    key={i}
                    className='rounded-xl bg-white/[0.05] border border-white/10 p-2 text-center space-y-0.5'
                  >
                    <MIcon className='size-3.5 text-[#00D632] mx-auto' />
                    <p className='text-[10px] font-bold text-white'>{m.label}</p>
                    <p dir='ltr' className='text-[9px] font-mono text-white/55'>
                      {m.sub}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* SLIDE 3: Zero-Sticker Customer Self-Scan */}
        {slide.key === 'scanner' && (
          <div
            key='scanner'
            className='w-full max-w-[310px] rounded-[24px] bg-gradient-to-br from-[#141A15] to-[#0D110E] border border-white/12 p-4 shadow-2xl space-y-3 animate-in fade-in zoom-in-95 duration-300'
          >
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <div className='size-6 rounded-full bg-[#00D632] text-[#061006] flex items-center justify-center font-black text-[9px]'>
                  GS
                </div>
                <span className='text-[11px] font-bold text-white/90'>
                  {isAr ? 'سكانر العميل الحي' : 'Live Customer Scan'}
                </span>
              </div>
              <span className='text-[10px] font-mono text-[#00D632] font-bold bg-[#00D632]/15 px-2 py-0.5 rounded-full'>
                0.1s
              </span>
            </div>

            {/* Laser Viewfinder Strip */}
            <div className='relative h-14 rounded-xl bg-black/70 border border-white/10 flex items-center justify-center overflow-hidden'>
              <div className='flex items-end gap-[3px] h-7 opacity-55'>
                {[2, 4, 2, 1, 3, 2, 4, 1, 2, 3, 2, 4, 1, 3, 2, 1, 4, 2].map((w, idx) => (
                  <span
                    key={idx}
                    className='bg-white rounded-[1px] h-full'
                    style={{ width: `${w * 2}px` }}
                  />
                ))}
              </div>
              <div
                className='absolute inset-x-3 h-[2px] bg-[#00D632] shadow-[0_0_12px_#00D632]'
                style={{ animation: 'loginScanLine 1.8s ease-in-out infinite' }}
              />
            </div>

            {/* Scanned Price Card with Live Offer */}
            <div className='rounded-2xl bg-[#00D632] text-[#061006] p-3.5 text-center space-y-1'>
              <div className='flex items-center justify-center gap-1.5'>
                <p className='text-xs font-extrabold'>
                  {isAr ? 'قهوة عربية محمصة 250 جم' : 'Roasted Coffee 250g'}
                </p>
                <span className='px-1.5 py-0.5 rounded-full bg-[#061006] text-[#00D632] text-[9px] font-black'>
                  -15%
                </span>
              </div>
              <div className='flex items-baseline justify-center gap-2' dir='ltr'>
                <span className='text-xs font-mono line-through opacity-60'>75.00</span>
                <span className='text-3xl font-mono font-black tracking-tight'>63.75</span>
                <span className='text-xs font-bold opacity-80'>LE</span>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 4: Dashboard, CRM & AI Copilot */}
        {slide.key === 'dashboard' && (
          <div
            key='dashboard'
            className='w-full max-w-[330px] space-y-2.5 animate-in fade-in zoom-in-95 duration-300'
          >
            <div className='grid grid-cols-2 gap-2.5'>
              <div className='rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 space-y-1'>
                <div className='flex items-center justify-between text-[#3EEA85]'>
                  <TrendingUp className='size-4' />
                  <span className='text-[10px] font-mono font-bold'>+24%</span>
                </div>
                <p dir='ltr' className='text-xl font-mono font-black text-white'>
                  18,450 <span className='text-[10px] font-bold text-white/60'>LE</span>
                </p>
                <p className='text-[10px] text-white/60 font-medium'>
                  {isAr ? 'مبيعات اليوم الحية' : "Today's Live Sales"}
                </p>
              </div>

              <div className='rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 space-y-1'>
                <div className='flex items-center justify-between text-[#3EEA85]'>
                  <Users className='size-4' />
                  <span className='text-[10px] font-mono font-bold'>CRM</span>
                </div>
                <p dir='ltr' className='text-xl font-mono font-black text-white'>
                  1,284
                </p>
                <p className='text-[10px] text-white/60 font-medium'>
                  {isAr ? 'عميل مسجل بالواتساب' : 'WhatsApp CRM Clients'}
                </p>
              </div>
            </div>

            {/* AI Copilot Insight Box */}
            <div className='rounded-2xl bg-gradient-to-r from-[#00D632]/18 via-[#00D632]/10 to-white/[0.04] border border-[#00D632]/30 p-3.5 space-y-1.5'>
              <div className='flex items-center gap-1.5 text-[10.5px] font-black text-[#3EEA85]'>
                <Sparkles className='size-3.5' />
                <span>{isAr ? 'المساعد الذكي AI Copilot' : 'AI Business Copilot'}</span>
              </div>
              <p className='text-[11px] text-white/85 leading-relaxed'>
                {isAr
                  ? '«أعلى فرع مبيعاً اليوم: فرع المعادي (42 فاتورة بدون ورق) — وفّرت 100% من تكلفة طباعة الإيصالات.»'
                  : '“Top branch today: Maadi (42 paperless orders) — 100% saved on thermal paper rolls.”'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom Dynamic Copy + Capability Chips + Slide Dots ── */}
      <div className='relative z-10 space-y-3 pt-2 border-t border-white/10'>
        <div className='space-y-1.5'>
          <h2 className='text-xl sm:text-[22px] font-extrabold tracking-tight leading-snug text-white'>
            {isAr ? slide.titleAr : slide.titleEn}
          </h2>
          <p className='text-xs text-white/65 leading-relaxed'>
            {isAr ? slide.subAr : slide.subEn}
          </p>
        </div>

        <div className='flex flex-wrap items-center justify-between gap-2 pt-1'>
          <div className='flex flex-wrap items-center gap-1.5'>
            {(isAr ? slide.chipsAr : slide.chipsEn).map((chip, i) => (
              <span
                key={i}
                className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-semibold text-white/85'
              >
                <Check className='size-2.5 text-[#00D632] stroke-[3]' />
                <span>{chip}</span>
              </span>
            ))}
          </div>

          {/* Interactive Progress Dots */}
          <div dir='ltr' className='flex items-center gap-1.5'>
            {SLIDES.map((s, idx) => (
              <button
                key={s.key}
                type='button'
                aria-label={s.tabEn}
                onClick={() => setActiveIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeIdx
                    ? 'w-5 bg-[#00D632]'
                    : 'w-1.5 bg-white/25 hover:bg-white/50'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
