import * as React from 'react'
import {
  BadgePercent,
  MessageCircle,
  Send,
  Users,
  CheckCheck,
  Sparkles,
  Check,
  Store,
  ScanLine,
} from 'lucide-react'

interface OffersCampaignsShowcaseProps {
  isRtl: boolean
}

const DEMO_CLIENTS = [
  { id: 'u1', nameAr: 'أحمد محمود', nameEn: 'Ahmed Mahmoud', orders: 8, phone: '+20 100 ••• 4821' },
  { id: 'u2', nameAr: 'ندى حسن', nameEn: 'Nada Hassan', orders: 5, phone: '+20 111 ••• 9034' },
  { id: 'u3', nameAr: 'كريم طارق', nameEn: 'Karim Tarek', orders: 12, phone: '+20 122 ••• 6712' },
]

export function OffersCampaignsShowcase({ isRtl }: OffersCampaignsShowcaseProps) {
  const [discountPct, setDiscountPct] = React.useState(20)
  const [sentState, setSentState] = React.useState<'idle' | 'sending' | 'sent'>('idle')

  const basePrice = 1850
  const discountedPrice = Math.round(basePrice * (1 - discountPct / 100))

  const handleBroadcastDemo = () => {
    if (sentState === 'sending') return
    setSentState('sending')
    window.setTimeout(() => {
      setSentState('sent')
    }, 850)
  }

  return (
    <section id='offers' className='bg-white py-20 sm:py-28 px-5 sm:px-8'>
      <div className='mx-auto max-w-[1200px]'>
        {/* Section Heading */}
        <div className='max-w-2xl mb-12 space-y-3'>
          <span className='inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#00a827]'>
            <BadgePercent className='size-4' />
            <span>
              {isRtl ? 'العروض والتسويق الذكي للعملاء' : 'Smart Offers & Customer Campaigns'}
            </span>
          </span>
          <h2
            className={`font-extrabold text-[#111111] ${
              isRtl
                ? 'text-3xl sm:text-5xl leading-[1.18]'
                : 'text-3xl sm:text-5xl leading-[1.06] tracking-[-0.035em]'
            }`}
          >
            {isRtl
              ? 'اعمل عروضك بضغطة، وابعتها لعملائك على واتساب.'
              : 'Launch live offers & send them straight to your customers.'}
          </h2>
          <p className='text-sm sm:text-base text-neutral-500 leading-relaxed'>
            {isRtl
              ? 'لأن كل عميل بيستلم فاتورته على واتساب بيتسجل تلقائياً في الـ CRM — تقدر في أي وقت تعمل خصم على منتجاتك ويسمّع فوراً في الـ POS والسكانر، وتبعته في رسالة واحدة لكل عملائك عشان يرجعوا يشتروا تاني!'
              : 'Every customer who receives a WhatsApp receipt is automatically saved to your CRM — launch a discount once to update POS & scanner prices live, then broadcast the promo straight to your shoppers on WhatsApp.'}
          </p>
        </div>

        {/* 2-Column Interactive Light Showcase */}
        <div className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'>
          {/* LEFT (6 cols): Interactive Offer Builder */}
          <div className='lg:col-span-6 rounded-[32px] bg-[#F7F7F8] border border-neutral-200/80 p-6 sm:p-8 flex flex-col justify-between gap-6'>
            <div className='space-y-5'>
              <div className='flex items-center justify-between gap-2'>
                <div className='flex items-center gap-2.5'>
                  <div className='size-10 rounded-2xl bg-[#111111] text-[#00D632] flex items-center justify-center shrink-0'>
                    <BadgePercent className='size-5' />
                  </div>
                  <div>
                    <h3 className='text-base font-extrabold text-[#111111]'>
                      {isRtl ? '1. صمّم عرضك في ثواني' : '1. Create an offer in seconds'}
                    </h3>
                    <p className='text-xs text-neutral-500'>
                      {isRtl ? 'جرّب تغيير نسبة الخصم وشوف السعر بيتحدث فوراً' : 'Pick a discount & watch live prices update'}
                    </p>
                  </div>
                </div>
                <span className='px-2.5 py-1 rounded-full bg-[#00D632]/15 text-[#008f20] text-[10.5px] font-extrabold'>
                  {isRtl ? 'تزامن لحظي' : 'Live Sync'}
                </span>
              </div>

              {/* Interactive Discount Selector */}
              <div className='space-y-2'>
                <span className='text-xs font-bold text-neutral-600'>
                  {isRtl ? 'اختر نسبة الخصم:' : 'Choose discount percentage:'}
                </span>
                <div className='grid grid-cols-4 gap-2'>
                  {[10, 15, 20, 30].map((pct) => {
                    const active = discountPct === pct
                    return (
                      <button
                        key={pct}
                        type='button'
                        onClick={() => {
                          setDiscountPct(pct)
                          setSentState('idle')
                        }}
                        className={`py-2.5 rounded-2xl font-mono text-sm font-black transition-all cursor-pointer border ${
                          active
                            ? 'bg-[#111111] text-[#00D632] border-[#111111] shadow-md'
                            : 'bg-white text-[#111111] border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        -{pct}%
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Live Product Preview Card */}
              <div className='rounded-3xl bg-white border border-neutral-200/80 p-4 flex items-center gap-4 shadow-xs'>
                <div className='relative size-20 rounded-2xl overflow-hidden bg-[#F5F5F7] shrink-0'>
                  <img
                    src='/products/pin-2-406731410121709327.jpg'
                    alt='Studio Wireless Headphones'
                    className='size-full object-cover'
                  />
                  <span
                    dir='ltr'
                    className='absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-full bg-[#00D632] text-[#061006] text-[9.5px] font-mono font-black'
                  >
                    -{discountPct}%
                  </span>
                </div>

                <div className='min-w-0 flex-1 space-y-1'>
                  <span className='inline-flex items-center gap-1 text-[10px] font-extrabold text-[#00a827]'>
                    <Sparkles className='size-3' />
                    <span>{isRtl ? 'عرض نهاية الأسبوع النشط' : 'Active Weekend Offer'}</span>
                  </span>
                  <h4 className='text-sm font-extrabold text-[#111111] truncate'>
                    {isRtl ? 'سماعة ستوديو لاسلكية' : 'Studio Wireless Headphones'}
                  </h4>
                  <div className='flex items-baseline gap-2' dir='ltr'>
                    <span className='text-xs font-mono line-through text-neutral-400'>
                      {basePrice.toLocaleString()} LE
                    </span>
                    <span className='text-lg font-mono font-black text-[#00a827]'>
                      {discountedPrice.toLocaleString()} LE
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Auto-Sync Targets */}
            <div className='pt-4 border-t border-neutral-200/80 flex flex-wrap items-center gap-2 text-[11px] font-bold text-neutral-700'>
              <span className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-200'>
                <Store className='size-3.5 text-[#00a827]' />
                <span>{isRtl ? 'يتطبق تلقائياً في الـ POS قبل الضريبة' : 'Auto-applied in POS before tax'}</span>
              </span>
              <span className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-200'>
                <ScanLine className='size-3.5 text-[#00a827]' />
                <span>{isRtl ? 'يظهر فوراً على سكانر العملاء' : 'Instant on customer scanner'}</span>
              </span>
            </div>
          </div>

          {/* RIGHT (6 cols): Send Offers to CRM Customers on WhatsApp */}
          <div className='lg:col-span-6 rounded-[32px] bg-[#F7F7F8] border border-neutral-200/80 p-6 sm:p-8 flex flex-col justify-between gap-6'>
            <div className='space-y-5'>
              <div className='flex items-center justify-between gap-2'>
                <div className='flex items-center gap-2.5'>
                  <div className='size-10 rounded-2xl bg-[#00D632] text-[#061006] flex items-center justify-center shrink-0'>
                    <MessageCircle className='size-5' />
                  </div>
                  <div>
                    <h3 className='text-base font-extrabold text-[#111111]'>
                      {isRtl ? '2. ابعته لعملائك على واتساب' : '2. Send to your CRM shoppers'}
                    </h3>
                    <p className='text-xs text-neutral-500'>
                      {isRtl
                        ? 'قاعدة عملاء جاهزة من الفواتير الرقمية السابقة'
                        : 'Ready audience built automatically from digital receipts'}
                    </p>
                  </div>
                </div>
                <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-[10.5px] font-extrabold text-[#111111]'>
                  <Users className='size-3 text-[#00a827]' />
                  <span>1,284</span>
                </span>
              </div>

              {/* Saved CRM Audience Preview */}
              <div className='space-y-2'>
                {DEMO_CLIENTS.map((c) => (
                  <div
                    key={c.id}
                    className='rounded-2xl bg-white border border-neutral-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2'
                  >
                    <div className='flex items-center gap-2.5 min-w-0'>
                      <span className='size-5 rounded-full bg-[#00D632] text-[#061006] flex items-center justify-center shrink-0'>
                        <Check className='size-3 stroke-[3]' />
                      </span>
                      <div className='min-w-0'>
                        <p className='text-xs font-extrabold text-[#111111] truncate'>
                          {isRtl ? c.nameAr : c.nameEn}
                        </p>
                        <p dir='ltr' className='text-[10px] font-mono text-neutral-400'>
                          {c.phone}
                        </p>
                      </div>
                    </div>
                    <span className='text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5F7F5] text-neutral-600 shrink-0'>
                      {isRtl ? `${c.orders} طلبات سابقة` : `${c.orders} past orders`}
                    </span>
                  </div>
                ))}
              </div>

              {/* Live WhatsApp Promo Bubble Preview */}
              <div className='rounded-2xl bg-[#E7FCEB] border border-[#00D632]/30 p-4 space-y-2'>
                <p className='text-xs text-[#061006] font-semibold leading-relaxed'>
                  {isRtl
                    ? `🎉 عرض خاص لعملائنا المميزين! احصل على خصم ${discountPct}% على سماعة ستوديو لاسلكية بسعر ${discountedPrice.toLocaleString()} ج.م بدلاً من ${basePrice.toLocaleString()} ج.م — متاح الآن في كل فروعنا 🌿`
                    : `🎉 Exclusive VIP Offer! Get ${discountPct}% OFF Studio Wireless Headphones — now ${discountedPrice.toLocaleString()} LE instead of ${basePrice.toLocaleString()} LE across all branches 🌿`}
                </p>
                <div className='flex items-center justify-end gap-1 text-[10px] font-mono text-[#15803d]'>
                  <span>{sentState === 'sent' ? (isRtl ? 'وصلت لـ 1,284 عميل' : 'Delivered to 1,284 clients') : 'WhatsApp'}</span>
                  <CheckCheck className={`size-3.5 ${sentState === 'sent' ? 'text-sky-500' : 'text-[#15803d]/50'}`} />
                </div>
              </div>
            </div>

            {/* Interactive Send Campaign Button */}
            <button
              type='button'
              onClick={handleBroadcastDemo}
              className={`w-full h-12 rounded-full text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${
                sentState === 'sent'
                  ? 'bg-[#00D632] text-[#061006]'
                  : 'bg-[#111111] hover:bg-neutral-800 text-white'
              }`}
            >
              {sentState === 'sending' ? (
                <span>{isRtl ? 'جاري إرسال العرض للعملاء...' : 'Broadcasting offer...'}</span>
              ) : sentState === 'sent' ? (
                <>
                  <CheckCheck className='size-4' />
                  <span>
                    {isRtl
                      ? `تم إرسال عرض الـ ${discountPct}% بنجاح لعملائك على واتساب ✓`
                      : `Sent ${discountPct}% offer to your WhatsApp clients ✓`}
                  </span>
                </>
              ) : (
                <>
                  <Send className='size-4 text-[#00D632]' />
                  <span>
                    {isRtl
                      ? `جرّب إرسال خصم ${discountPct}% لعملائك الآن`
                      : `Test-send ${discountPct}% offer to clients`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
