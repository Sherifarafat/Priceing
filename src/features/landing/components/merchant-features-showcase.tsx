import * as React from 'react'
import {
  Monitor,
  Wifi,
  MessageCircle,
  ScanLine,
  BadgePercent,
  Users,
  Boxes,
  Store,
  BarChart3,
  Sparkles,
  WifiOff,
  CreditCard,
  RotateCcw,
  FileSpreadsheet,
  ShieldCheck,
  Palette,
  Receipt,
  Briefcase,
  Check,
} from 'lucide-react'

interface MerchantFeaturesShowcaseProps {
  isRtl: boolean
}

type FeatureCategory = 'all' | 'pos' | 'receipts_crm' | 'inventory_offers' | 'analytics_admin'

interface MerchantFeatureItem {
  id: string
  category: Exclude<FeatureCategory, 'all'>
  featured?: boolean
  accent?: 'dark' | 'green' | 'light'
  icon: React.ComponentType<{ className?: string }>
  badgeAr: string
  badgeEn: string
  titleAr: string
  titleEn: string
  descAr: string
  descEn: string
  highlightsAr: string[]
  highlightsEn: string[]
  subIcons?: React.ComponentType<{ className?: string }>[]
}

const FEATURES: MerchantFeatureItem[] = [
  {
    id: 'offline-pos',
    category: 'pos',
    featured: true,
    accent: 'dark',
    icon: Monitor,
    badgeAr: 'نقطة بيع سحابية وأوفلاين',
    badgeEn: 'Offline-First POS',
    titleAr: 'نقطة بيع احترافية تعمل حتى بدون إنترنت',
    titleEn: 'Pro POS Terminal that works 100% Offline',
    descAr:
      'بيع مستمر بدون توقف على الكمبيوتر أو التابلت أو الموبايل مع قارئ باركود، دفع كاش وكارد وإنستاباي ودفع مقسّم، تعليق فواتير، ومزامنة تلقائية بمجرد عودة الإنترنت.',
    descEn:
      'Keep selling on desktop, tablet, or mobile with hardware barcode support, Cash, Card, InstaPay & Split payments, held orders, and automatic cloud sync the moment Wi-Fi returns.',
    highlightsAr: [
      'مزامنة أوفلاين آمنة بدون فقدان أي فاتورة',
      'دفع مقسّم (كاش + إنستاباي + كارد) مع رقم مرجعي',
      'شاشة دخول سريعة بـ PIN لكل كاشير ومرتجعات بـ PIN المدير',
      'وضع شاشة مستقلة معزولة لكل متجر على الموبايل والتابلت',
    ],
    highlightsEn: [
      'Zero-downtime Offline Queue with duplicate-safe sync',
      'Split payments (Cash + InstaPay + Card) with ref numbers',
      '4-digit Cashier PIN login & Manager-PIN returns/restock',
      'Standalone merchant-isolated POS mode for mobile & counter',
    ],
    subIcons: [WifiOff, CreditCard, RotateCcw],
  },
  {
    id: 'paperless-receipts',
    category: 'receipts_crm',
    featured: true,
    accent: 'green',
    icon: Wifi,
    badgeAr: 'صفر ورق · NFC + واتساب',
    badgeEn: 'Zero Paper · NFC + WhatsApp',
    titleAr: 'فواتير رقمية بلمسة NFC وواتساب PDF تلقائي',
    titleEn: 'Paperless NFC Tap & Auto WhatsApp PDF Receipts',
    descAr:
      'وفّر 100% من تكلفة الطابعات الحرارية ورولات الورق. العميل يستلم فاتورته بلمسة NFC، أو تصل PDF تلقائياً على واتساب، مع مصمم فواتير كامل بهوية متجرك وإيصال هدايا.',
    descEn:
      'Cut 100% of thermal paper rolls and printer hassles. Deliver branded receipts via 1-tap NFC, auto WhatsApp PDF, live QR screen, or price-free Gift Receipt mode.',
    highlightsAr: [
      'ريسيت NFC فوري بدون تحميل أي تطبيق + زر تحميل PDF',
      'ربط رقم واتساب متجرك بـ QR لإرسال PDF تلقائياً للعميل',
      'مصمم فواتير مرئي (اللوجو، الألوان، الرقم الضريبي، الباركود)',
      'وضع إيصال الهدية (إخفاء الأسعار مع صلاحية الاستبدال)',
    ],
    highlightsEn: [
      'Instant NFC tap receipt in browser + 1-click PDF download',
      'Link store WhatsApp via QR for automatic PDF delivery',
      'Visual Invoice Designer (logo, colors, tax ID & notices)',
      'Gift Receipt mode hides prices while enabling exchanges',
    ],
    subIcons: [MessageCircle, Palette, Receipt],
  },
  {
    id: 'customer-self-scan',
    category: 'pos',
    accent: 'light',
    icon: ScanLine,
    badgeAr: 'سكانر العميل',
    badgeEn: 'Customer Self-Scan',
    titleAr: 'مسح الأسعار والعروض في 0.1 ثانية بدون ستيكر',
    titleEn: '0.1s Barcode Price & Offer Scanner',
    descAr:
      'العميل يمسح QR المتجر بكاميرا موبايله (بدون تطبيق) ويوجه الكاميرا لأي باركود ليعرف السعر الحقيقي والخصم النشط وإجمالي سلته قبل الكاشير.',
    descEn:
      'Shoppers scan your store QR right in their browser to check live prices, see active offers, and calculate their basket total before checkout.',
    highlightsAr: [
      'تحديث السعر مرة واحدة يظهر لكل العملاء فوراً',
      'سلة تسوق مدمجة للمقارنة وحساب الإجمالي بـ LE',
    ],
    highlightsEn: [
      'Update prices once — every shopper sees it live',
      'Built-in customer basket calculator in real time',
    ],
  },
  {
    id: 'offers-and-fees',
    category: 'inventory_offers',
    accent: 'light',
    icon: BadgePercent,
    badgeAr: 'العروض والضرائب',
    badgeEn: 'Offers & Taxes',
    titleAr: 'تحكم مركزي في الخصومات والضرائب والرسوم',
    titleEn: 'Dashboard-Controlled Offers, VAT & Fees',
    descAr:
      'أنشئ عروضاً (نسبة % أو مبلغ ثابت) وفعّل ضرائب ورسوم متجرك من الداشبورد لتُطبق تلقائياً على نقطة البيع وسكانر العملاء — الخصم لكل منتج قبل الضريبة والضريبة على الإجمالي.',
    descEn:
      'Launch percentage or fixed product offers and configure VAT or service fees in one place — synced automatically to POS, Customer Scan, and receipts.',
    highlightsAr: [
      'تطبيق الخصم تلقائياً لكل صنف بدون تدخل يدوي من الكاشير',
      'حساب الضريبة والرسوم بدقة على صافي الإجمالي بعد الخصم',
    ],
    highlightsEn: [
      'Per-item offers applied automatically before tax',
      'Dynamic merchant fees & VAT calculated on net total',
    ],
  },
  {
    id: 'clients-crm',
    category: 'receipts_crm',
    accent: 'light',
    icon: Users,
    badgeAr: 'إدارة العملاء CRM',
    badgeEn: 'Clients CRM',
    titleAr: 'سجل عملاء ذكي مرتبط برقم الهاتف والواتساب',
    titleEn: 'Smart Phone & WhatsApp Clients CRM',
    descAr:
      'أي عميل يستلم فاتورته على واتساب أو يترك رقمه عند الكاشير يُحفظ تلقائياً مع عدد طلباته وإجمالي مشترياته وتعرف عليه نقطة البيع في زيارته القادمة فوراً.',
    descEn:
      'Automatically builds customer profiles from POS checkouts and WhatsApp receipts with instant phone lookup, order count, total spent, and visit history.',
    highlightsAr: [
      'تعرّف فوري على اسم العميل بمجرد إدخال رقمه في POS',
      'تتبع إجمالي الإنفاق، عدد الطلبات وملاحظات العميل',
    ],
    highlightsEn: [
      'Instant cashier auto-lookup by customer phone',
      'Tracks total spend, order frequency & client notes',
    ],
  },
  {
    id: 'inventory-services-excel',
    category: 'inventory_offers',
    accent: 'light',
    icon: Boxes,
    badgeAr: 'المخزون والخدمات والإكسيل',
    badgeEn: 'Inventory, Services & Excel',
    titleAr: 'مخزون لحظي، خدمات فرعية ورفع جماعي بالإكسيل',
    titleEn: 'Live Stock Guard, Services & Bulk Excel Hub',
    descAr:
      'خصم تلقائي من المخزون مع كل فاتورة وحماية تمنع بيع منتج نفد رصيده، دعم كامل لبيع الخدمات والإضافات، واستيراد وتعديل آلاف المنتجات بملف Excel واحد.',
    descEn:
      'Auto-deducts stock on every sale with out-of-stock protection, supports sellable services & add-ons, and imports or bulk-updates catalogs via Excel.',
    highlightsAr: [
      'منع بيع المنتجات النافدة + استرجاع المخزون تلقائياً مع المرتجع',
      'استيراد وتصدير وتعديل جماعي للمنتجات والأسعار بـ Excel',
    ],
    highlightsEn: [
      'Real-time out-of-stock guard + auto restock on returns',
      'Full Excel bulk import, bulk price edit & export',
    ],
    subIcons: [FileSpreadsheet, Briefcase],
  },
  {
    id: 'branches-staff-audit',
    category: 'analytics_admin',
    accent: 'light',
    icon: Store,
    badgeAr: 'الفروع والموظفين والأمان',
    badgeEn: 'Multi-Branch & Security',
    titleAr: 'إدارة متعددة الفروع، صلاحيات دقيقة وسجل عمليات',
    titleEn: 'Multi-Branch, Roles & Full Audit Logs',
    descAr:
      'أدر كل فروعك من حساب واحد مع رمز QR مستقل لكل فرع، ربط كل كاشير بفرعه، صلاحيات مخصصة للموظفين، وسجل Audit Log شامل قابل للتصفية والتصدير.',
    descEn:
      'Run all branches from one portal with branch-specific QRs, branch-locked cashiers, granular role permissions, and filterable, exportable Audit Logs.',
    highlightsAr: [
      'ربط الكاشير بفرع محدد مع صلاحيات دقيقة لكل شاشة',
      'سجل عمليات كامل (Audit Log) بفلاتر تاريخ وتصدير Excel/CSV',
    ],
    highlightsEn: [
      'Branch-locked cashiers & granular staff permissions',
      'Complete Audit Logs with date-range filters & CSV/Excel export',
    ],
    subIcons: [ShieldCheck],
  },
  {
    id: 'reports-ai-copilot',
    category: 'analytics_admin',
    accent: 'light',
    icon: BarChart3,
    badgeAr: 'التقارير والمساعد الذكي',
    badgeEn: 'Reports & AI Copilot',
    titleAr: 'تحليلات مبيعات لحظية ومساعد AI متصل بمتجرك',
    titleEn: 'Live Analytics & Built-in AI Business Copilot',
    descAr:
      'راقب الإيرادات، طرق الدفع، أكثر المنتجات مبيعاً ومسحاً، وفواتير كل فترة زمنية، واسأل المساعد الذكي AI Copilot بالعربي أو الإنجليزي عن أداء متجرك في أي لحظة.',
    descEn:
      'Monitor revenue, payment methods, top sellers, and scan telemetry with rich date filters — plus ask your built-in AI Copilot live questions about your store data.',
    highlightsAr: [
      'تقارير فواتير ومبيعات متقدمة مع تصدير فوري ومراجعة سريعة',
      'مساعد AI يحلل مبيعاتك ومخزونك وعروضك مباشرة من الداتابيز',
    ],
    highlightsEn: [
      'Advanced sales & invoice filters with instant side-view & export',
      'AI Copilot answers questions directly from live store data',
    ],
    subIcons: [Sparkles],
  },
]

export function MerchantFeaturesShowcase({ isRtl }: MerchantFeaturesShowcaseProps) {
  const [activeCat, setActiveCat] = React.useState<FeatureCategory>('all')

  const tabs: { id: FeatureCategory; ar: string; en: string }[] = [
    { id: 'all', ar: 'كل المميزات (8)', en: 'All Features (8)' },
    { id: 'pos', ar: 'نقطة البيع والسكانر', en: 'POS & Scanner' },
    { id: 'receipts_crm', ar: 'فواتير بدون ورق و CRM', en: 'Paperless & CRM' },
    { id: 'inventory_offers', ar: 'المخزون والعروض', en: 'Stock & Offers' },
    { id: 'analytics_admin', ar: 'الإدارة والذكاء AI', en: 'Admin & AI' },
  ]

  const visibleFeatures =
    activeCat === 'all' ? FEATURES : FEATURES.filter((f) => f.category === activeCat)

  return (
    <section id='features' className='bg-[#F7F7F8] py-24 sm:py-32 border-y border-neutral-200/70'>
      <div className='mx-auto max-w-[1200px] px-5 sm:px-8'>
        {/* Section Heading */}
        <div className='flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10'>
          <div className='max-w-2xl space-y-3'>
            <span className='inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#00a827]'>
              <Sparkles className='size-3.5' />
              <span>{isRtl ? 'منظومة متكاملة للتاجر' : 'Complete Merchant Platform'}</span>
            </span>
            <h2
              className={`font-extrabold text-[#111111] ${
                isRtl
                  ? 'text-3xl sm:text-5xl leading-[1.18]'
                  : 'text-3xl sm:text-5xl leading-[1.06] tracking-[-0.035em]'
              }`}
            >
              {isRtl
                ? 'كل ما يحتاجه متجرك لإدارة البيع بدون ورق.'
                : 'Everything your store needs in one sleek OS.'}
            </h2>
            <p className='text-sm sm:text-base text-neutral-500 leading-relaxed'>
              {isRtl
                ? 'مش مجرد سكانر أسعار — Green Scan بيجمعلك نقطة البيع أوفلاين، فواتير الـ NFC وواتساب، المخزون، العروض، العملاء، الفروع، والذكاء الاصطناعي في مكان واحد.'
                : 'Far beyond barcode price checking — Green Scan unifies offline POS, NFC & WhatsApp paperless receipts, inventory, offers, CRM, branches, and AI analytics.'}
            </p>
          </div>

          {/* Interactive Category Filter Pills */}
          <div className='flex flex-wrap items-center gap-1.5'>
            {tabs.map((tab) => {
              const active = activeCat === tab.id
              return (
                <button
                  key={tab.id}
                  type='button'
                  onClick={() => setActiveCat(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111] shadow-sm'
                      : 'bg-white text-neutral-600 border-neutral-200/80 hover:border-neutral-400 hover:text-[#111111]'
                  }`}
                >
                  {isRtl ? tab.ar : tab.en}
                </button>
              )
            })}
          </div>
        </div>

        {/* Dynamic Bento Grid */}
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5'>
          {visibleFeatures.map((feat) => {
            const Icon = feat.icon
            const isFeaturedWide = activeCat === 'all' && feat.featured
            const isDark = feat.accent === 'dark'
            const isGreen = feat.accent === 'green'

            const colSpanClass =
              activeCat === 'all'
                ? isFeaturedWide
                  ? 'md:col-span-2 lg:col-span-3'
                  : 'md:col-span-1 lg:col-span-2'
                : 'md:col-span-1 lg:col-span-3'

            return (
              <div
                key={feat.id}
                className={`${colSpanClass} rounded-[30px] p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 border ${
                  isDark
                    ? 'bg-[#111111] text-white border-[#111111] shadow-[0_20px_50px_rgba(0,0,0,0.16)]'
                    : isGreen
                      ? 'bg-[#00D632] text-[#061006] border-[#00D632] shadow-[0_20px_50px_rgba(0,214,50,0.22)]'
                      : 'bg-white text-[#111111] border-neutral-200/80 hover:border-neutral-300 hover:shadow-lg'
                }`}
              >
                <div className='space-y-4'>
                  {/* Top Row: Icon + Badge + Sub-icons */}
                  <div className='flex items-center justify-between gap-2'>
                    <div className='flex items-center gap-2.5'>
                      <div
                        className={`size-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          isDark
                            ? 'bg-[#00D632] text-[#061006]'
                            : isGreen
                              ? 'bg-[#061006] text-[#00D632]'
                              : 'bg-[#111111] text-[#00D632]'
                        }`}
                      >
                        <Icon className={`size-5 ${feat.id === 'paperless-receipts' ? 'rotate-90' : ''}`} />
                      </div>
                      <span
                        className={`text-[11px] font-extrabold px-3 py-1 rounded-full ${
                          isDark
                            ? 'bg-white/10 text-[#3EEA85]'
                            : isGreen
                              ? 'bg-[#061006]/12 text-[#061006]'
                              : 'bg-[#00D632]/12 text-[#008f20]'
                        }`}
                      >
                        {isRtl ? feat.badgeAr : feat.badgeEn}
                      </span>
                    </div>

                    {feat.subIcons && feat.subIcons.length > 0 && (
                      <div className='hidden sm:flex items-center gap-1.5'>
                        {feat.subIcons.map((SubIcon, sIdx) => (
                          <span
                            key={sIdx}
                            className={`size-8 rounded-xl flex items-center justify-center ${
                              isDark
                                ? 'bg-white/[0.07] text-white/75'
                                : isGreen
                                  ? 'bg-[#061006]/10 text-[#061006]'
                                  : 'bg-[#F5F5F7] text-neutral-600'
                            }`}
                          >
                            <SubIcon className='size-4' />
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Title & Description */}
                  <div className='space-y-2'>
                    <h3
                      className={`font-extrabold tracking-tight leading-snug ${
                        isFeaturedWide ? 'text-xl sm:text-2xl' : 'text-lg'
                      }`}
                    >
                      {isRtl ? feat.titleAr : feat.titleEn}
                    </h3>
                    <p
                      className={`text-xs sm:text-[13.5px] leading-relaxed ${
                        isDark
                          ? 'text-neutral-300'
                          : isGreen
                            ? 'text-[#061006]/85 font-medium'
                            : 'text-neutral-500'
                      }`}
                    >
                      {isRtl ? feat.descAr : feat.descEn}
                    </p>
                  </div>
                </div>

                {/* Highlights Checklist */}
                <ul
                  className={`space-y-2 pt-4 border-t ${
                    isDark
                      ? 'border-white/10'
                      : isGreen
                        ? 'border-[#061006]/15'
                        : 'border-neutral-100'
                  }`}
                >
                  {(isRtl ? feat.highlightsAr : feat.highlightsEn).map((hl, i) => (
                    <li
                      key={i}
                      className={`flex items-start gap-2 text-xs font-semibold leading-snug ${
                        isDark
                          ? 'text-neutral-200'
                          : isGreen
                            ? 'text-[#061006]'
                            : 'text-neutral-700'
                      }`}
                    >
                      <span
                        className={`mt-0.5 size-4 rounded-full flex items-center justify-center shrink-0 ${
                          isDark
                            ? 'bg-[#00D632] text-[#061006]'
                            : isGreen
                              ? 'bg-[#061006] text-[#00D632]'
                              : 'bg-[#00D632]/15 text-[#009924]'
                        }`}
                      >
                        <Check className='size-2.5 stroke-[3]' />
                      </span>
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
