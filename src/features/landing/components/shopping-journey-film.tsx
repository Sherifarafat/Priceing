import * as React from 'react'
import { Check, FileText, Film, Monitor, Sparkles, Wifi } from 'lucide-react'

interface ShoppingJourneyFilmProps {
  isRtl: boolean
}

interface FilmChapter {
  id: string
  image: string
  stepEn: string
  stepAr: string
  titleEn: string
  titleAr: string
  subtitleEn: string
  subtitleAr: string
}

const CHAPTER_DURATION_MS = 4000
const FILM_CHAPTERS: FilmChapter[] = [
  {
    id: 'scan',
    image: '/images/landing/scene-green-scan.jpg',
    stepEn: '01 · Shelf Scan',
    stepAr: '01 · مسح السعر',
    titleEn: 'Customer scans barcode on the shelf',
    titleAr: 'العميل يمسح باركود المنتج على الرف',
    subtitleEn:
      'No paper price tag needed — 0.1s camera scan reveals the live price and active -15% offer.',
    subtitleAr:
      'بدون ستيكر ورق على الرف — مسحة كاميرا في 0.1 ثانية بتظهر السعر الحقيقي وعرض خصم 15%.',
  },
  {
    id: 'pos',
    image: '/images/landing/scene-pos-terminal.jpg?v=2',
    stepEn: '02 · Tablet POS',
    stepAr: '02 · كاشير التابلت',
    titleEn: 'Cashier rings up on one sleek tablet',
    titleAr: 'الكاشير يسجل الطلب على تابلت واحد كبير',
    subtitleEn:
      'Just one tablet on the counter — offers and taxes apply automatically from your Dashboard.',
    subtitleAr:
      'تابلت واحد فقط على الكاونتر بدون زحمة — العروض والضرائب بتتحسب أوتوماتيك من الداشبورد.',
  },
  {
    id: 'checkout',
    image: '/images/landing/scene-offline-pos.jpg',
    stepEn: '03 · Instant Pay',
    stepAr: '03 · تأكيد الدفع',
    titleEn: 'Checkout confirmed in a tap',
    titleAr: 'تأكيد الدفع في ثانية بصوت الكاش',
    subtitleEn:
      'Cash, Card, or InstaPay — works seamlessly online or offline with instant confirmation.',
    subtitleAr:
      'كاش أو كارد أو إنستاباي — تأكيد لحظي شغال أونلاين وأوفلاين بدون أي توقف.',
  },
  {
    id: 'nfc',
    image: '/images/landing/scene-nfc-receipt.jpg',
    stepEn: '04 · NFC Tap',
    stepAr: '04 · لمسة NFC',
    titleEn: 'Customer taps phone on NFC stand',
    titleAr: 'العميل يلمس موبايله على استاند الـ NFC',
    subtitleEn:
      'Zero thermal printers, zero paper rolls — the branded digital receipt opens immediately.',
    subtitleAr:
      'صفر ورق وصفر طابعات حرارية — فاتورة المتجر الرقمية بتفتح على موبايل العميل بلمسة واحدة.',
  },
  {
    id: 'receipt',
    image: '/images/landing/scene-whatsapp-receipt.jpg',
    stepEn: '05 · WhatsApp PDF',
    stepAr: '05 · فاتورة واتساب',
    titleEn: 'Branded PDF receipt lands on WhatsApp',
    titleAr: 'الفاتورة PDF توصل على واتساب العميل فوراً',
    subtitleEn:
      'Ready to download anytime in 1 tap — and the customer is saved automatically to your CRM.',
    subtitleAr:
      'جاهزة للتحميل PDF في أي وقت بضغطة واحدة — والعميل بيتسجل تلقائياً في قاعدة عملائك.',
  },
]

export function ShoppingJourneyFilm({ isRtl }: ShoppingJourneyFilmProps) {
  const [currentChapterIdx, setCurrentChapterIdx] = React.useState(0)

  React.useEffect(() => {
    const interval = setInterval(() => {
      setCurrentChapterIdx((prev) => (prev + 1) % FILM_CHAPTERS.length)
    }, CHAPTER_DURATION_MS)
    return () => clearInterval(interval)
  }, [])

  const currentChapter = FILM_CHAPTERS[currentChapterIdx]

  return (
    <section id='journey-film' className='bg-[#F5F5F7] py-20 sm:py-28'>
      <div className='mx-auto max-w-[1180px] px-5 sm:px-8'>
        {/* Section Heading */}
        <div className='max-w-2xl mx-auto text-center space-y-3.5 mb-10 sm:mb-12'>
          <span className='inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200/80 text-xs font-bold text-[#009924] shadow-xs'>
            <Film className='size-3.5' />
            <span>
              {isRtl
                ? 'رحلة الشراء الكاملة · من الرف للريسيت'
                : 'Full In-Store Journey · Shelf to Receipt'}
            </span>
          </span>

          <h2
            className={`font-extrabold text-[#111111] ${
              isRtl
                ? 'text-3xl sm:text-5xl leading-[1.18]'
                : 'text-3xl sm:text-5xl leading-[1.05] tracking-[-0.035em]'
            }`}
          >
            {isRtl
              ? 'شاهد رحلة الشراء كاملة من الرف لحد الريسيت.'
              : 'Watch a full purchase from shelf scan to receipt.'}
          </h2>

          <p className='text-sm sm:text-base text-neutral-500 leading-relaxed'>
            {isRtl
              ? 'تجربة العميل والكاشير خطوة بخطوة — سريعة، ذكية، ومن غير ورقة واحدة.'
              : 'Follow the real customer & cashier flow step by step — fast, effortless, and 100% paperless.'}
          </p>
        </div>

        {/* Clean Autoplaying 16:9 Cinema Frame (No Play/Replay buttons, No footer bar — Caption text only) */}
        <div className='rounded-[32px] bg-[#0B0B0D] p-2.5 sm:p-3.5 shadow-[0_32px_80px_-28px_rgba(0,0,0,0.45)] border border-black/10'>
          <div className='relative aspect-[16/10] sm:aspect-[16/9] w-full rounded-[24px] overflow-hidden bg-[#111113] select-none'>
            {/* Smooth Crossfade + Subtle Ken Burns Motion */}
            {FILM_CHAPTERS.map((chapter, idx) => {
              const isActive = idx === currentChapterIdx
              return (
                <img
                  key={chapter.id}
                  src={chapter.image}
                  alt={isRtl ? chapter.titleAr : chapter.titleEn}
                  className={`absolute inset-0 size-full object-cover object-center transition-opacity duration-700 ease-out ${
                    isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                  style={{
                    transform: isActive ? 'scale(1.07)' : 'scale(1.0)',
                    transitionProperty: 'opacity, transform',
                    transitionDuration: isActive ? '700ms, 4200ms' : '700ms, 700ms',
                    transitionTimingFunction: 'ease-out, linear',
                  }}
                />
              )
            })}

            {/* Soft Bottom Editorial Gradient */}
            <div className='pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/15 to-black/20' />

            {/* Top Chapter Step Pill */}
            <div className='absolute top-4 sm:top-5 inset-x-4 sm:inset-x-6 z-20 flex items-center'>
              <div className='inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white text-xs font-semibold'>
                <span className='size-2 rounded-full bg-[#00D632] animate-pulse' />
                <span>{isRtl ? currentChapter.stepAr : currentChapter.stepEn}</span>
              </div>
            </div>

            {/* Synchronized Live Scene HUD Overlays */}
            <div className='pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 pb-12 sm:pb-16'>
              {currentChapterIdx === 0 && (
                <div className='animate-in fade-in zoom-in-95 duration-500 rounded-2xl bg-[#111114]/88 backdrop-blur-xl border border-white/15 p-3.5 sm:p-4 text-white shadow-2xl max-w-[300px] w-full flex items-center gap-3'>
                  <img
                    src='/products/pin-2-406731410121709327.jpg'
                    alt='Product'
                    className='size-14 rounded-xl object-cover shrink-0 border border-white/10'
                  />
                  <div className='min-w-0 flex-1'>
                    <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00D632]/20 text-[#00D632] text-[10px] font-bold'>
                      <Sparkles className='size-2.5' />
                      {isRtl ? 'خصم فوري 15%' : 'Live Offer -15%'}
                    </span>
                    <p className='text-xs sm:text-sm font-bold truncate mt-1'>
                      {isRtl ? 'سماعة بلوتوث برو' : 'Wireless Pro Headset'}
                    </p>
                    <div className='flex items-baseline gap-2 mt-0.5'>
                      <span
                        dir='ltr'
                        className='text-sm sm:text-base font-extrabold text-[#00D632] tabular-nums'
                      >
                        1,572.50 LE
                      </span>
                      <span
                        dir='ltr'
                        className='text-[11px] text-white/45 line-through tabular-nums'
                      >
                        1,850
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {currentChapterIdx === 1 && (
                <div className='animate-in fade-in slide-in-from-bottom-3 duration-500 rounded-2xl bg-[#111114]/90 backdrop-blur-xl border border-white/15 px-4 py-3.5 text-white shadow-2xl max-w-[320px] w-full space-y-2'>
                  <div className='flex items-center justify-between text-[11px] text-white/60'>
                    <span className='inline-flex items-center gap-1.5 font-semibold text-white'>
                      <Monitor className='size-3.5 text-[#00D632]' />
                      {isRtl ? 'كاشير تابلت واحد' : 'Single Tablet POS'}
                    </span>
                    <span dir='ltr' className='font-mono text-[#00D632]'>
                      #INV-0085
                    </span>
                  </div>
                  <div className='flex items-center justify-between pt-1 border-t border-white/10'>
                    <span className='text-xs text-white/80'>
                      {isRtl ? 'الإجمالي بعد الخصم' : 'Net Total (Offer applied)'}
                    </span>
                    <span dir='ltr' className='text-base font-extrabold tabular-nums'>
                      1,572.50 LE
                    </span>
                  </div>
                </div>
              )}

              {currentChapterIdx === 2 && (
                <div className='animate-in fade-in zoom-in-90 duration-400 rounded-3xl bg-[#111114]/90 backdrop-blur-xl border border-[#00D632]/35 px-7 py-5 text-center text-white shadow-2xl space-y-2'>
                  <div className='mx-auto size-12 rounded-full bg-[#00D632] text-[#051207] flex items-center justify-center shadow-[0_0_30px_rgba(0,214,50,0.5)]'>
                    <Check className='size-6 stroke-[3]' />
                  </div>
                  <p className='text-sm font-bold tracking-tight'>
                    {isRtl ? 'تم الدفع بنجاح' : 'Payment Success'}
                  </p>
                  <p dir='ltr' className='text-xs text-white/65 tabular-nums'>
                    1,572.50 LE · Cash / InstaPay
                  </p>
                </div>
              )}

              {currentChapterIdx === 3 && (
                <div className='animate-in fade-in zoom-in-95 duration-500 rounded-full bg-[#111114]/88 backdrop-blur-xl border border-[#00D632]/40 px-5 py-3 text-white shadow-2xl flex items-center gap-3'>
                  <span className='relative flex size-9 items-center justify-center rounded-full bg-[#00D632]/20 text-[#00D632]'>
                    <span className='absolute inset-0 rounded-full bg-[#00D632]/30 animate-ping' />
                    <Wifi className='size-4 rotate-90 relative z-10' />
                  </span>
                  <div>
                    <p className='text-xs sm:text-sm font-bold'>
                      {isRtl ? 'لمسة NFC · ريسيت فوري' : 'NFC Tap · Instant Receipt'}
                    </p>
                    <p className='text-[11px] text-[#00D632] font-semibold'>
                      {isRtl ? '0% ورق · بدون طابعة حرارية' : '0% Paper · Zero thermal rolls'}
                    </p>
                  </div>
                </div>
              )}

              {currentChapterIdx === 4 && (
                <div className='animate-in fade-in slide-in-from-top-3 duration-500 rounded-2xl bg-white/96 backdrop-blur-xl border border-white p-3.5 sm:p-4 text-[#111111] shadow-2xl max-w-[330px] w-full flex items-center gap-3'>
                  <div className='size-11 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm'>
                    <FileText className='size-5' />
                  </div>
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center justify-between gap-2'>
                      <p className='text-xs font-extrabold truncate'>
                        {isRtl ? 'واتساب · متجر Green Scan' : 'WhatsApp · Green Scan Store'}
                      </p>
                      <span className='text-[10px] font-semibold text-neutral-400 shrink-0'>
                        {isRtl ? 'الآن' : 'Now'}
                      </span>
                    </div>
                    <p dir='ltr' className='text-[11px] font-mono text-neutral-700 truncate mt-0.5'>
                      INV-2026-0085.pdf · 1,572.50 LE
                    </p>
                    <p className='text-[10px] font-bold text-[#009924] mt-0.5'>
                      {isRtl ? '✓✓ تم الإرسال وحفظ العميل في CRM' : '✓✓ Delivered & saved to CRM'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Clean Bottom Caption Text Only */}
            <div className='absolute bottom-0 inset-x-0 z-30 p-5 sm:p-7'>
              <div className='max-w-2xl'>
                <h3 className='text-lg sm:text-2xl font-extrabold text-white leading-snug'>
                  {isRtl ? currentChapter.titleAr : currentChapter.titleEn}
                </h3>
                <p className='text-xs sm:text-sm text-white/85 leading-relaxed mt-1'>
                  {isRtl ? currentChapter.subtitleAr : currentChapter.subtitleEn}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
