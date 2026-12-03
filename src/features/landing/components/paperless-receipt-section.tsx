import * as React from 'react'
import {
  Wifi,
  MessageCircle,
  QrCode,
  Gift,
  Check,
  CheckCheck,
  Download,
  FileText,
  Leaf,
  Printer,
  Palette,
  Sparkles,
  Ban,
} from 'lucide-react'

interface PaperlessReceiptSectionProps {
  isRtl: boolean
}

type ReceiptChannel = 'nfc' | 'whatsapp' | 'qr_gift'

export function PaperlessReceiptSection({ isRtl }: PaperlessReceiptSectionProps) {
  const [channel, setChannel] = React.useState<ReceiptChannel>('nfc')
  const [giftPreview, setGiftPreview] = React.useState(false)

  const channels: {
    id: ReceiptChannel
    icon: React.ComponentType<{ className?: string }>
    labelAr: string
    labelEn: string
    subAr: string
    subEn: string
  }[] = [
    {
      id: 'nfc',
      icon: Wifi,
      labelAr: 'ريسيت NFC بلمسة',
      labelEn: '1-Tap NFC Receipt',
      subAr: 'لمسة واحدة على موبايل العميل',
      subEn: 'One tap straight to customer phone',
    },
    {
      id: 'whatsapp',
      icon: MessageCircle,
      labelAr: 'واتساب PDF تلقائي',
      labelEn: 'Auto WhatsApp PDF',
      subAr: 'تتبعت فوراً من رقم متجرك',
      subEn: 'Sent automatically from your store',
    },
    {
      id: 'qr_gift',
      icon: QrCode,
      labelAr: 'QR حي + إيصال هدية',
      labelEn: 'Live QR & Gift Mode',
      subAr: 'مسح فوري وإخفاء الأسعار للهدايا',
      subEn: 'Instant scan & price-free gift receipts',
    },
  ]

  return (
    <section id='paperless' className='bg-white py-20 sm:py-28 px-5 sm:px-8'>
      <style>{`
        @keyframes landingNfcPulse {
          0%   { transform: scale(0.7); opacity: 0.75; }
          100% { transform: scale(2.15); opacity: 0; }
        }
        @keyframes landingReceiptLift {
          0%, 100% { transform: translateY(0px); }
          50%      { transform: translateY(-6px); }
        }
      `}</style>

      <div className='mx-auto max-w-[1200px] rounded-[40px] bg-[#090C0A] text-white p-6 sm:p-10 lg:p-14 relative overflow-hidden border border-white/10 shadow-[0_32px_90px_rgba(0,0,0,0.22)]'>
        {/* Ambient Green Glows */}
        <div className='pointer-events-none absolute -top-28 end-0 size-96 rounded-full bg-[#00D632]/18 blur-[120px]' />
        <div className='pointer-events-none absolute -bottom-28 start-0 size-80 rounded-full bg-[#00D632]/12 blur-[100px]' />

        {/* Header Row */}
        <div className='relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center'>
          {/* Left Copy + Channel Switcher (6 cols) */}
          <div className='lg:col-span-6 space-y-6'>
            <div className='inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#00D632]/15 border border-[#00D632]/30 text-[#3EEA85] text-xs font-bold'>
              <Leaf className='size-3.5' />
              <span>
                {isRtl ? '100% بدون فاتورة ورق · صديق للبيئة' : '100% Paperless Receipts · Zero Waste'}
              </span>
            </div>

            <h2
              className={`font-extrabold text-white ${
                isRtl
                  ? 'text-3xl sm:text-5xl leading-[1.18]'
                  : 'text-3xl sm:text-5xl leading-[1.06] tracking-[-0.035em]'
              }`}
            >
              {isRtl ? (
                <>
                  معندناش فاتورة ورق.
                  <span className='block text-[#00D632] mt-1'>ريسيت NFC وواتساب في ثانية.</span>
                </>
              ) : (
                <>
                  Zero paper receipts.
                  <span className='block text-[#00D632] mt-1'>NFC tap & WhatsApp in 1 second.</span>
                </>
              )}
            </h2>

            <p className='text-sm sm:text-base text-neutral-400 leading-relaxed'>
              {isRtl
                ? 'انسَ طابعات الإيصالات الحرارية، رولات الورق، والأعطال اليومية. في Green Scan كل فاتورة تخرج رقمية فاخرة بتصميم وهوية متجرك — العميل يستلمها بلمسة NFC أو تصله PDF تلقائياً على واتساب جاهزة للحفظ والمرتجعات.'
                : 'Forget thermal printers, paper roll refills, and faded receipts. Every Green Scan checkout delivers a branded digital receipt via 1-tap NFC or automatic WhatsApp PDF — ready to download and verify returns anytime.'}
            </p>

            {/* Interactive 3-Channel Selector Cards */}
            <div className='space-y-2.5 pt-1'>
              {channels.map((c) => {
                const Icon = c.icon
                const active = channel === c.id
                return (
                  <button
                    key={c.id}
                    type='button'
                    onClick={() => setChannel(c.id)}
                    className={`w-full p-4 rounded-2xl border text-start flex items-center gap-3.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#00D632] text-[#061006] border-[#00D632] shadow-[0_12px_32px_rgba(0,214,50,0.28)]'
                        : 'bg-white/[0.04] text-white border-white/10 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div
                      className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#061006] text-[#00D632]' : 'bg-white/10 text-[#3EEA85]'
                      }`}
                    >
                      <Icon className={`size-5 ${c.id === 'nfc' ? 'rotate-90' : ''}`} />
                    </div>
                    <div className='min-w-0 flex-1'>
                      <p className='text-sm font-extrabold'>{isRtl ? c.labelAr : c.labelEn}</p>
                      <p
                        className={`text-xs mt-0.5 ${
                          active ? 'text-[#061006]/75 font-semibold' : 'text-neutral-400'
                        }`}
                      >
                        {isRtl ? c.subAr : c.subEn}
                      </p>
                    </div>
                    <span
                      className={`size-6 rounded-full flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#061006] text-[#00D632]' : 'border border-white/20 text-transparent'
                      }`}
                    >
                      <Check className='size-3.5 stroke-[3]' />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right Live Interactive Visual Stage (6 cols) */}
          <div className='lg:col-span-6'>
            <div className='rounded-[30px] bg-gradient-to-b from-white/[0.07] to-white/[0.02] border border-white/12 p-5 sm:p-7 min-h-[430px] flex flex-col justify-between relative overflow-hidden'>
              {/* Top Status Strip */}
              <div className='flex items-center justify-between gap-2 pb-4 border-b border-white/10'>
                <div className='inline-flex items-center gap-2 text-xs font-bold text-white/90'>
                  <span className='size-2 rounded-full bg-[#00D632] animate-pulse' />
                  <span>
                    {channel === 'nfc'
                      ? isRtl
                        ? 'محاكاة لمسة NFC على الكاشير'
                        : 'Live NFC Counter Tap'
                      : channel === 'whatsapp'
                        ? isRtl
                          ? 'إرسال PDF تلقائي عبر واتساب المتجر'
                          : 'Merchant WhatsApp Auto-PDF'
                        : isRtl
                          ? 'عرض الفاتورة الحية وإيصال الهدايا'
                          : 'Live QR & Gift Receipt Mode'}
                  </span>
                </div>

                <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/25 text-rose-300 text-[10px] font-bold'>
                  <Ban className='size-3' />
                  <span>{isRtl ? 'بدون طابعة ورق' : 'No Paper Printer'}</span>
                </span>
              </div>

              {/* ── MODE 1: NFC TAP PREVIEW ── */}
              {channel === 'nfc' && (
                <div
                  key='nfc-stage'
                  className='flex-1 flex flex-col items-center justify-center py-6 space-y-5 animate-in fade-in zoom-in-95 duration-300'
                >
                  {/* Animated NFC Stand Emblem */}
                  <div className='relative flex items-center justify-center'>
                    <span
                      className='absolute size-16 rounded-full border-2 border-[#00D632]/70'
                      style={{ animation: 'landingNfcPulse 2s cubic-bezier(0.22,1,0.36,1) infinite' }}
                    />
                    <span
                      className='absolute size-16 rounded-full border-2 border-[#00D632]/45'
                      style={{ animation: 'landingNfcPulse 2s cubic-bezier(0.22,1,0.36,1) 0.7s infinite' }}
                    />
                    <div className='relative z-10 size-16 rounded-2xl bg-[#00D632] text-[#061006] shadow-[0_0_40px_rgba(0,214,50,0.45)] flex flex-col items-center justify-center'>
                      <Wifi className='size-7 rotate-90' />
                      <span className='text-[9px] font-black tracking-widest mt-0.5'>NFC</span>
                    </div>
                  </div>

                  {/* Floating Digital Receipt Phone Card */}
                  <div
                    className='w-full max-w-[320px] rounded-[24px] bg-white text-[#101410] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.45)] space-y-3'
                    style={{ animation: 'landingReceiptLift 4.2s ease-in-out infinite' }}
                  >
                    <div className='flex items-center justify-between border-b border-neutral-100 pb-2.5'>
                      <div className='flex items-center gap-2'>
                        <div className='size-8 rounded-xl bg-[#111111] text-[#00D632] flex items-center justify-center font-black text-xs'>
                          GS
                        </div>
                        <div>
                          <p className='text-xs font-black leading-tight'>
                            {isRtl ? 'متجر جرين سكان' : 'Green Scan Store'}
                          </p>
                          <p className='text-[10px] text-neutral-400 font-mono' dir='ltr'>
                            #INV-2026-0084
                          </p>
                        </div>
                      </div>
                      <span className='px-2 py-0.5 rounded-full bg-[#e8f9ec] text-[#15803d] text-[10px] font-black'>
                        {isRtl ? 'مدفوعة ✓' : 'PAID ✓'}
                      </span>
                    </div>

                    <div className='space-y-1.5 text-[11px]'>
                      <div className='flex justify-between items-center'>
                        <span className='font-semibold text-neutral-700'>
                          {isRtl ? 'قهوة محمصة ×2' : 'Roasted Coffee ×2'}
                          <span className='ms-1.5 text-[9.5px] font-bold text-[#059624]'>-15%</span>
                        </span>
                        <span className='font-mono font-bold' dir='ltr'>
                          127.50 LE
                        </span>
                      </div>
                      <div className='flex justify-between items-center'>
                        <span className='font-semibold text-neutral-700'>
                          {isRtl ? 'عسل طبيعي 500 جم' : 'Organic Honey 500g'}
                        </span>
                        <span className='font-mono font-bold' dir='ltr'>
                          217.50 LE
                        </span>
                      </div>
                    </div>

                    <div className='pt-2.5 border-t border-dashed border-neutral-200 flex items-center justify-between'>
                      <div>
                        <span className='block text-[9.5px] text-neutral-400 font-semibold'>
                          {isRtl ? 'الإجمالي النهائي' : 'Grand Total'}
                        </span>
                        <span dir='ltr' className='font-mono text-base font-black text-[#101410]'>
                          345.00 LE
                        </span>
                      </div>
                      <span className='inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#00D632] text-[#061006] text-[11px] font-black'>
                        <Download className='size-3.5' />
                        <span>{isRtl ? 'تحميل الفاتورة' : 'Download PDF'}</span>
                      </span>
                    </div>
                  </div>

                  <p className='text-[11px] text-neutral-400 text-center'>
                    {isRtl
                      ? 'بمجرد ملامسة الموبايل يفتح الإيصال مباشرة في المتصفح بدون تحميل أي تطبيق.'
                      : 'Tap any iPhone or Android — the receipt opens natively in the browser with zero apps.'}
                  </p>
                </div>
              )}

              {/* ── MODE 2: WHATSAPP AUTO-PDF PREVIEW ── */}
              {channel === 'whatsapp' && (
                <div
                  key='whatsapp-stage'
                  className='flex-1 flex flex-col justify-center py-5 space-y-3.5 animate-in fade-in zoom-in-95 duration-300'
                >
                  {/* Simulated WhatsApp Header */}
                  <div className='rounded-2xl bg-[#0B141A] border border-white/10 overflow-hidden shadow-2xl'>
                    <div className='bg-[#1F2C34] px-4 py-3 flex items-center justify-between'>
                      <div className='flex items-center gap-2.5'>
                        <div className='size-9 rounded-full bg-[#00D632] text-[#061006] flex items-center justify-center font-black text-xs'>
                          GS
                        </div>
                        <div>
                          <p className='text-xs font-bold text-white'>
                            {isRtl ? 'متجرك الرسمي (واتساب)' : 'Your Official Store'}
                          </p>
                          <p className='text-[10px] text-[#25D366] font-semibold'>
                            {isRtl ? 'متصل · إرسال تلقائي مفعل' : 'Connected · Auto-send active'}
                          </p>
                        </div>
                      </div>
                      <MessageCircle className='size-4 text-[#25D366]' />
                    </div>

                    {/* Chat Thread */}
                    <div className='p-4 space-y-3 bg-[#0B141A]'>
                      {/* Auto PDF Document Bubble */}
                      <div className='max-w-[92%] rounded-2xl rounded-ts-sm bg-[#005C4B] p-3 space-y-2.5 shadow-md'>
                        <div className='rounded-xl bg-black/25 p-2.5 flex items-center gap-3'>
                          <div className='size-10 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0 font-black text-[10px]'>
                            PDF
                          </div>
                          <div className='min-w-0 flex-1'>
                            <p dir='ltr' className='text-xs font-bold text-white truncate'>
                              INV-2026-0084.pdf
                            </p>
                            <p className='text-[10px] text-white/70'>
                              {isRtl ? 'صفحة واحدة · 48 KB · PDF' : '1 page · 48 KB · PDF'}
                            </p>
                          </div>
                          <Download className='size-4 text-white/80 shrink-0' />
                        </div>

                        <p className='text-[11.5px] text-white/95 leading-relaxed'>
                          {isRtl
                            ? 'شكراً لتسوقك معنا! مرفق فاتورتك الإلكترونية #INV-2026-0084 بإجمالي 345.00 ج.م — بدون ورق 🌿'
                            : 'Thank you for shopping with us! Attached is your paperless receipt #INV-2026-0084 for 345.00 LE 🌿'}
                        </p>

                        <div className='flex items-center justify-end gap-1 text-[10px] text-white/65 font-mono'>
                          <span>22:04</span>
                          <CheckCheck className='size-3.5 text-[#53BDEB]' />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className='flex flex-wrap items-center justify-center gap-2 text-[11px] text-neutral-300'>
                    <span className='inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10'>
                      <Check className='size-3 text-[#00D632]' />
                      <span>{isRtl ? 'ربط مباشر بمسح QR مرة واحدة' : '1-time QR WhatsApp link'}</span>
                    </span>
                    <span className='inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10'>
                      <Check className='size-3 text-[#00D632]' />
                      <span>{isRtl ? 'يحفظ رقم العميل تلقائياً في CRM' : 'Auto-saves client to CRM'}</span>
                    </span>
                  </div>
                </div>
              )}

              {/* ── MODE 3: LIVE QR & GIFT RECEIPT PREVIEW ── */}
              {channel === 'qr_gift' && (
                <div
                  key='qr-stage'
                  className='flex-1 flex flex-col items-center justify-center py-5 space-y-4 animate-in fade-in zoom-in-95 duration-300'
                >
                  {/* Interactive Gift Mode Switch */}
                  <div className='inline-flex items-center p-1 rounded-full bg-white/10 border border-white/15'>
                    <button
                      type='button'
                      onClick={() => setGiftPreview(false)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                        !giftPreview ? 'bg-[#00D632] text-[#061006]' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {isRtl ? 'فاتورة عادية' : 'Standard Receipt'}
                    </button>
                    <button
                      type='button'
                      onClick={() => setGiftPreview(true)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                        giftPreview ? 'bg-[#00D632] text-[#061006]' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      <Gift className='size-3' />
                      <span>{isRtl ? 'إيصال هدية (بدون أسعار)' : 'Gift Receipt'}</span>
                    </button>
                  </div>

                  {/* Interactive Branded Receipt Preview */}
                  <div className='w-full max-w-[320px] rounded-[24px] bg-white text-[#101410] p-4 shadow-2xl space-y-3'>
                    <div className='flex items-center justify-between border-b border-neutral-100 pb-2.5'>
                      <div className='flex items-center gap-2'>
                        <Palette className='size-4 text-[#00a827]' />
                        <span className='text-xs font-black'>
                          {isRtl ? 'مصمم الفواتير المخصص' : 'Custom Branded Receipt'}
                        </span>
                      </div>
                      {giftPreview && (
                        <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9.5px] font-black'>
                          <Gift className='size-2.5' />
                          <span>{isRtl ? 'هدية' : 'Gift'}</span>
                        </span>
                      )}
                    </div>

                    <div className='space-y-1.5 text-[11px]'>
                      <div className='flex justify-between'>
                        <span className='font-semibold'>{isRtl ? 'عطر فانيليا 100 مل' : 'Vanilla Perfume 100ml'}</span>
                        <span className='font-mono font-bold' dir='ltr'>
                          {giftPreview ? '×1' : '690.00 LE'}
                        </span>
                      </div>
                      <div className='flex justify-between'>
                        <span className='font-semibold'>{isRtl ? 'تغليف هدايا فاخر' : 'Luxury Gift Wrap'}</span>
                        <span className='font-mono font-bold' dir='ltr'>
                          {giftPreview ? '×1' : '60.00 LE'}
                        </span>
                      </div>
                    </div>

                    <div className='pt-2.5 border-t border-dashed border-neutral-200 flex items-center justify-between gap-3'>
                      {giftPreview ? (
                        <p className='text-[10px] font-bold text-neutral-600 leading-snug'>
                          {isRtl
                            ? '🎁 الأسعار مخفية — صالح للاستبدال خلال 14 يوم برقم الإيصال.'
                            : '🎁 Prices hidden — valid for exchange using receipt QR.'}
                        </p>
                      ) : (
                        <div>
                          <span className='block text-[9.5px] text-neutral-400'>
                            {isRtl ? 'الإجمالي' : 'Total'}
                          </span>
                          <span dir='ltr' className='font-mono text-base font-black'>
                            750.00 LE
                          </span>
                        </div>
                      )}
                      <div className='size-12 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0'>
                        <QrCode className='size-7 text-[#101410]' />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Feature Bar inside stage */}
              <div className='pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400'>
                <span className='inline-flex items-center gap-1.5'>
                  <FileText className='size-3.5 text-[#00D632]' />
                  <span>{isRtl ? 'تخصيص اللوجو والألوان والرقم الضريبي' : 'Custom logo, colors & tax ID'}</span>
                </span>
                <span className='inline-flex items-center gap-1 text-[#3EEA85] font-bold'>
                  <Sparkles className='size-3' />
                  <span>{isRtl ? 'متاح بكل الباقات' : 'Included in plans'}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 3-Metric Zero-Paper Impact Strip */}
        <div className='relative z-10 mt-10 pt-8 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4'>
          {[
            {
              icon: Printer,
              stat: '0',
              titleAr: 'رول ورق حراري شهرياً',
              titleEn: 'Thermal paper rolls',
              descAr: 'توفير كامل لتكلفة الطابعات الحرارية، الورق، والصيانة.',
              descEn: 'Eliminate printer hardware, paper refills, and jams.',
            },
            {
              icon: Wifi,
              stat: '< 1s',
              titleAr: 'استلام فوري بالـ NFC وواتساب',
              titleEn: 'NFC & WhatsApp delivery',
              descAr: 'العميل يحتفظ بفاتورته PDF على موبايله للأبد بدون ما تضيع.',
              descEn: 'Customers keep a sharp PDF copy on their phone forever.',
            },
            {
              icon: QrCode,
              stat: '100%',
              titleAr: 'أرشفة سحابية ومرتجعات سهلة',
              titleEn: 'Cloud archive & returns',
              descAr: 'بحث فوري عن أي فاتورة أو استبدال بالـ QR ورقم الفاتورة.',
              descEn: 'Verify returns and exchanges instantly via QR or invoice ID.',
            },
          ].map((m, idx) => {
            const Icon = m.icon
            return (
              <div
                key={idx}
                className='rounded-2xl bg-white/[0.04] border border-white/10 p-5 flex items-start gap-4'
              >
                <div className='size-11 rounded-xl bg-[#00D632]/15 text-[#3EEA85] flex items-center justify-center shrink-0'>
                  <Icon className='size-5' />
                </div>
                <div className='space-y-1'>
                  <div className='flex items-baseline gap-2'>
                    <span dir='ltr' className='text-2xl font-mono font-black text-[#00D632]'>
                      {m.stat}
                    </span>
                    <span className='text-xs font-extrabold text-white'>
                      {isRtl ? m.titleAr : m.titleEn}
                    </span>
                  </div>
                  <p className='text-xs text-neutral-400 leading-relaxed'>
                    {isRtl ? m.descAr : m.descEn}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
