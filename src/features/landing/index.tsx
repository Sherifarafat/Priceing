import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CreditCard,
  Gift,
  Globe,
  KeyRound,
  Leaf,
  MessageCircle,
  Monitor,
  RefreshCw,
  ScanLine,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useDirection } from '@/context/direction-provider'
import { setCookie } from '@/lib/cookies'
import { PaperlessReceiptSection } from './components/paperless-receipt-section'
import { ShoppingJourneyFilm } from './components/shopping-journey-film'
import { TabletPosShowcase } from './components/tablet-pos-showcase'
import { MerchantFeaturesShowcase } from './components/merchant-features-showcase'
import { OffersCampaignsShowcase } from './components/offers-campaigns-showcase'
import { InteractivePricingSection } from './components/interactive-pricing-section'

type Lang = 'en' | 'ar'

interface StoryScene {
  id: string
  image: string
  isSolution?: boolean
  icon: React.ComponentType<{ className?: string }>
  rotateIcon?: boolean
  badgeEn: string
  badgeAr: string
  chipEn: string
  chipAr: string
  calloutEn: string
  calloutAr: string
  titleEn: string
  titleAr: string
  descEn: string
  descAr: string
  priceTag?: string
}

const HERO_STORY_SCENES: StoryScene[] = [
  {
    id: 'nfc-receipt',
    image: '/images/landing/scene-nfc-receipt.jpg',
    isSolution: true,
    icon: Wifi,
    rotateIcon: true,
    badgeEn: '1-Tap NFC Receipt',
    badgeAr: 'ريسيت NFC بدون ورق',
    chipEn: 'NFC Tap Receipt',
    chipAr: 'ريسيت NFC بلمسة',
    calloutEn: 'Zero paper · Instant tap-to-phone',
    calloutAr: 'صفر ورق · بلمسة واحدة على الموبايل',
    titleEn: 'Tap once. Receipt delivered.',
    titleAr: 'لمسة واحدة. الفاتورة على موبايل العميل.',
    descEn:
      'No thermal printer, no paper rolls. Shoppers tap their phone on the NFC stand and open a branded receipt with 1-click PDF download.',
    descAr:
      'بدون طابعة ورق أو رولات حرارية — العميل يلمس موبايله على استاند الـ NFC فتفتح فاتورته فوراً جاهزة للتحميل PDF.',
    priceTag: 'NFC',
  },
  {
    id: 'whatsapp-receipt',
    image: '/images/landing/scene-whatsapp-receipt.jpg',
    isSolution: true,
    icon: MessageCircle,
    badgeEn: 'Auto WhatsApp PDF',
    badgeAr: 'فاتورة واتساب PDF',
    chipEn: 'WhatsApp Receipt',
    chipAr: 'فواتير واتساب PDF',
    calloutEn: 'Auto-sent PDF from your store number',
    calloutAr: 'إرسال PDF تلقائي من رقم متجرك',
    titleEn: 'Digital receipts straight to WhatsApp.',
    titleAr: 'فاتورتك PDF توصل واتساب تلقائياً.',
    descEn:
      'Every checkout sends a clean custom-branded PDF receipt straight to the customer’s WhatsApp — and saves them automatically to your CRM.',
    descAr:
      'بمجرد تأكيد الدفع بتوصل الفاتورة PDF بهوية متجرك على واتساب العميل فوراً، ويتسجل العميل تلقائياً في الـ CRM.',
    priceTag: 'PDF',
  },
  {
    id: 'smart-pos',
    image: '/images/landing/scene-pos-terminal.jpg?v=2',
    isSolution: true,
    icon: Monitor,
    badgeEn: 'Single-Tablet POS',
    badgeAr: 'POS على تابلت واحد كبير',
    chipEn: 'Tablet POS',
    chipAr: 'POS على تابلت واحد',
    calloutEn: 'One sleek tablet · Cash · Card · InstaPay',
    calloutAr: 'تابلت واحد كبير · كاش · كارد · إنستاباي',
    titleEn: 'Just one sleek tablet. Zero register clutter.',
    titleAr: 'تابلت واحد كبير بس. بدون أجهزة ضخمة ولا ورق.',
    descEn:
      'No bulky dual-screen machines or paper printers — run your full POS with Split payments, Cashier PINs, Held Orders & live Dashboard offers on a single tablet.',
    descAr:
      'مش محتاج جهاز كاشير ضخم بشاشتين ولا طابعة ورق — كل نقطة البيع بالدفع المقسّم وPIN الكاشير وعروض الداشبورد شغالة على تابلت واحد شيك.',
    priceTag: 'POS',
  },
  {
    id: 'offline-pos',
    image: '/images/landing/scene-offline-pos.jpg',
    isSolution: true,
    icon: WifiOff,
    badgeEn: 'Offline-First Mode',
    badgeAr: 'يعمل بدون إنترنت',
    chipEn: 'Offline POS',
    chipAr: 'البيع أوفلاين',
    calloutEn: 'Zero downtime · Auto cloud sync',
    calloutAr: 'بيع مستمر · مزامنة سحابية تلقائية',
    titleEn: 'Never stop selling when Wi-Fi drops.',
    titleAr: 'البيع ما بيوقفش حتى لو النت فصل.',
    descEn:
      'Keep ringing up busy rush-hour lines completely offline on tablet or mobile — every invoice syncs safely to the cloud once internet returns.',
    descAr:
      'كمّل البيع بسلاسة وقت الزحمة حتى بدون إنترنت على التابلت أو الموبايل، وكل الفواتير بتتزامن تلقائياً مع السحابة فور عودة الاتصال.',
    priceTag: 'Offline',
  },
  {
    id: 'price-scanner',
    image: '/images/landing/scene-green-scan.jpg',
    isSolution: true,
    icon: ScanLine,
    badgeEn: 'Customer Self-Scan',
    badgeAr: 'سكانر الأسعار والعروض',
    chipEn: 'Price Scanner',
    chipAr: 'سكانر السعر الحي',
    calloutEn: '0.1s live price & active offers',
    calloutAr: 'السعر والعرض الحي في 0.1 ثانية',
    titleEn: 'One scan. Zero shelf stickers.',
    titleAr: 'مسحة واحدة. ولا ستيكر على الرف.',
    descEn:
      'Shoppers scan your store QR in their browser — zero app downloads — to check live prices, active discounts, and basket totals before checkout.',
    descAr:
      'العميل يمسح QR المتجر من متصفح موبايله بدون تطبيق، ويعرف السعر الحقيقي والعروض النشطة وإجمالي سلته فوراً.',
    priceTag: '0.1s',
  },
]

const SCENE_DURATION_MS = 4400

const APPLE_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "SF Arabic", "Plus Jakarta Sans", "Readex Pro", system-ui, sans-serif'

const copy = {
  en: {
    nav: {
      paperless: 'Paperless NFC',
      features: 'Features',
      stores: 'For Stores',
      how: 'How it works',
      pricing: 'Pricing',
      login: 'Log in',
      signup: 'Start Free Demo',
    },
    hero: {
      pill: '100% Paperless Retail OS · 24h Free Interactive Demo',
      title1: 'Zero paper receipts.',
      title2: 'One smart store OS.',
      sub: 'Offline-first POS, 1-tap NFC & automatic WhatsApp PDF receipts with zero paper printers, live 0.1s customer price scanning, offers, CRM, and AI analytics — all built into one platform.',
      ctaTrial: 'Start Free Demo',
      ctaLogin: 'Log in',
      highlights: [
        { icon: Leaf, text: 'Zero paper receipts' },
        { icon: Wifi, text: '1-Tap NFC receipt', rotate: true },
        { icon: MessageCircle, text: 'Auto WhatsApp PDF' },
        { icon: WifiOff, text: 'Offline-first POS' },
      ],
      reelLabel: 'Real-life in-store experience',
      liveFeedTitle: 'Live store story',
      liveFeedSub: 'Tap any scene below to explore',
    },
    problem: {
      eyebrow: 'Zero shelf stickers · Instant price scan',
      title: 'Ditch paper price tags. One scan reveals the live price.',
      sub: 'No more peeling stickers, missing shelf prices, or wasted hours re-labeling groceries, cosmetics, and apparel. One store QR lets shoppers scan any barcode in 0.1s right in their browser.',
      points: [
        'Eliminate torn, faded, or missing shelf tags across every aisle',
        'Update prices & offers once in Dashboard — live immediately everywhere',
        'Works for supermarkets, cosmetics, and fashion with zero app downloads',
      ],
      img1Label: 'Before · Missing & torn stickers',
      img2Label: 'After · Instant 0.1s live scan',
    },
    stores: {
      eyebrow: 'Designed for modern retail',
      title: 'Made for supermarkets, cosmetics, and fashion.',
      sub: 'Whether you display groceries, luxury skincare, or seasonal collections, Green Scan keeps your shelves spotless and your checkout 100% paperless.',
      cards: [
        {
          image: '/images/landing/scene-green-scan.jpg',
          pill: 'Supermarkets & Groceries',
          title: 'Fast offline POS & instant shelf prices',
          desc: 'Shoppers scan items on the go, cashiers check out in seconds even offline, and receipts go straight via NFC or WhatsApp.',
        },
        {
          image: '/images/landing/scene-cosmetics.jpg',
          pill: 'Cosmetics & Beauty',
          title: 'Spotless packaging & branded digital receipts',
          desc: 'Keep perfume boxes sticker-free and delight clients with luxury custom-branded PDF receipts and Gift Receipt mode.',
        },
        {
          image: '/images/landing/scene-fashion.jpg',
          pill: 'Fashion & Apparel',
          title: '1-click seasonal sales & effortless exchanges',
          desc: 'Launch dashboard offers across POS and customer scan instantly — with QR-verified returns and automatic stock restocking.',
        },
      ],
    },
    how: {
      eyebrow: 'POS cashier flow',
      title: 'From PIN login to paperless receipt in seconds.',
      steps: [
        {
          num: '01',
          title: 'Unlock shift with Cashier PIN',
          desc: 'Each cashier signs in with their personal PIN on one large tablet — tracking shifts, drawers, and role permissions automatically.',
        },
        {
          num: '02',
          title: 'Scan & ring up on one tablet',
          desc: 'Tap products or scan barcodes in 0.1s. Dashboard offers, active taxes, held orders, and live stock guard apply automatically.',
        },
        {
          num: '03',
          title: 'Check out online or offline',
          desc: 'Accept Cash, Card, InstaPay, or Split payments in a single tap — keeps selling even if internet drops and syncs automatically.',
        },
        {
          num: '04',
          title: 'Send NFC or WhatsApp PDF receipt',
          desc: 'Zero thermal printers. Customers tap NFC or receive a branded PDF receipt on WhatsApp while inventory and CRM update live.',
        },
      ],
      trust: [
        { icon: Monitor, text: 'Runs on one large tablet — zero bulky registers' },
        { icon: RefreshCw, text: 'Auto offline-to-cloud POS sync' },
        { icon: Leaf, text: '100% paperless — zero thermal rolls' },
      ],
    },
    pricing: {
      eyebrow: 'Simple pricing',
      title: 'Start free for 30 days.',
      sub: 'Try the complete Green Scan paperless platform risk-free. No credit card needed — upgrade whenever you’re ready.',
      trialPill: '30-day free trial on every plan',
      monthly: 'Monthly',
      yearly: 'Yearly',
      saveBadge: 'Save 20%',
      perMonth: '/ month',
      trialNote: 'Free for 30 days · Cancel anytime',
      cta: 'Start 30-day free trial',
      popularBadge: 'Most popular',
      plans: [
        {
          id: 'starter',
          name: 'Starter',
          desc: 'For single stores, boutiques & mini-markets going paperless.',
          monthlyPrice: 299,
          yearlyPrice: 239,
          popular: false,
          features: [
            '1 branch + Offline-First POS terminal',
            'Paperless NFC Tap & QR digital receipts (zero paper)',
            'Up to 1,000 products + live customer price scanner',
            'Dashboard offers, discounts & dynamic fees/VAT',
            'Custom Invoice Brand Designer & Gift Receipts',
          ],
        },
        {
          id: 'growth',
          name: 'Growth',
          desc: 'For growing supermarkets, cosmetics & fashion brands.',
          monthlyPrice: 599,
          yearlyPrice: 479,
          popular: true,
          features: [
            'Up to 5 branches + dedicated QR & mobile POS',
            'Auto WhatsApp PDF receipts from your store number',
            'Unlimited products, bulk Excel hub & live stock guard',
            'Clients CRM + Split payments (Cash, Card, InstaPay)',
            'Cashier PINs, Manager-PIN returns & Audit Logs',
            'Built-in AI Business Copilot & live sales reports',
          ],
        },
        {
          id: 'chain',
          name: 'Retail Chain',
          desc: 'For hypermarkets & multi-city retail chains.',
          monthlyPrice: 1299,
          yearlyPrice: 1039,
          popular: false,
          features: [
            'Unlimited branches, POS terminals & QR endpoints',
            'Full NFC + WhatsApp PDF + Custom Brand Designer',
            'Granular staff roles, permissions & exportable audits',
            'Dedicated catalog onboarding & Excel migration help',
            'Priority account manager & SLA support',
          ],
        },
      ],
    },
    finale: {
      pill: '100% paperless · 24h Free Demo',
      title: 'Ready to run a 100% paperless smart store?',
      sub: 'Launch your offline-ready POS, NFC & WhatsApp PDF receipts, customer scanner, and CRM in seconds — try the full merchant demo free for 24 hours.',
      ctaSignUp: 'Start Free Demo',
      ctaLogin: 'Log in',
    },
    footer: {
      tagline: '100% paperless POS, NFC & WhatsApp receipts, and sticker-free shopping.',
      pricing: 'Pricing',
      login: 'Log in',
      signup: 'Start Free Demo',
      rights: '© 2026 Green Scan. All rights reserved.',
    },
  },
  ar: {
    nav: {
      paperless: 'بدون ورق (NFC)',
      features: 'المميزات',
      stores: 'أنواع المتاجر',
      how: 'كيف يعمل',
      pricing: 'الأسعار',
      login: 'تسجيل الدخول',
      signup: 'ابدأ تجربة ديمو مجانية',
    },
    hero: {
      pill: 'منظومة متكاملة 100% بدون ورق · تجربة ديمو مجانية 24 ساعة',
      title1: 'وداعاً للورق.',
      title2: 'أهلاً بالمتجر الذكي.',
      sub: 'نقطة بيع احترافية تعمل بدون إنترنت، فواتير رقمية فورية بلمسة NFC وواتساب PDF بدون طابعة ورق واحدة، سكانر أسعار حي للعملاء، عروض وCRM ومساعد AI — كل متجرك في منصة واحدة.',
      ctaTrial: 'ابدأ تجربة ديمو مجانية',
      ctaLogin: 'تسجيل الدخول',
      highlights: [
        { icon: Leaf, text: 'بدون فاتورة ورق 100%' },
        { icon: Wifi, text: 'ريسيت NFC بلمسة', rotate: true },
        { icon: MessageCircle, text: 'واتساب PDF تلقائي' },
        { icon: WifiOff, text: 'POS يعمل أوفلاين' },
      ],
      reelLabel: 'تجربة واقعية داخل المتجر',
      liveFeedTitle: 'قصة التسوق الحقيقية',
      liveFeedSub: 'اضغط على أي مشهد للتنقل',
    },
    problem: {
      eyebrow: 'وداعاً لستيكرات الأسعار على الرف',
      title: 'لا ستيكر بيتقطع، ولا تعب تغيير أسعار — مسحة واحدة بتظهر السعر.',
      sub: 'بدل الاستيكرات اللي بتقع وتضيع ساعات فريقك مع كل تغيير سعر في السوبر ماركت أو مستحضرات التجميل أو الملابس، عميلك يمسح الباركود بكاميرا موبايله ويعرف السعر والعرض الحي في 0.1 ثانية.',
      points: [
        'أرفف نظيفة بدون ستيكرات مقطوعة أو باهتة أو أسعار مش واضحة',
        'عدّل السعر أو العرض مرة واحدة في الداشبورد ويظهر لحظياً لكل عميل',
        'مناسب للسوبر ماركت ومستحضرات التجميل والملابس بدون تحميل أي تطبيق',
      ],
      img1Label: 'المشكلة · ستيكر تالف أو سعر مش باين',
      img2Label: 'الحل · مسح فوري في 0.1 ثانية',
    },
    stores: {
      eyebrow: 'مصمم لكل المتاجر العصرية',
      title: 'مثالي للسوبر ماركت، مستحضرات التجميل، ومتاجر الملابس.',
      sub: 'سواء كنت بتبيع منتجات غذائية، عطور ومستحضرات تجميل فاخرة، أو ملابس وعروض موسمية — أرففك شيك وكاشيرك 100% بدون ورق.',
      cards: [
        {
          image: '/images/landing/scene-green-scan.jpg',
          pill: 'السوبر ماركت والبقالة',
          title: 'POS سريع أوفلاين وأسعار فورية في كل ممر',
          desc: 'العميل يمسح المنتج ويحسب سلتة، والكاشير يخلص الدفع في ثواني حتى لو النت فصل ويبعت الفاتورة NFC أو واتساب.',
        },
        {
          image: '/images/landing/scene-cosmetics.jpg',
          pill: 'متاجر مستحضرات التجميل',
          title: 'عبوات بدون ستيكر وفواتير رقمية فاخرة',
          desc: 'حافظي على شياكة زجاجات العطور بدون ستيكر سعر، مع إيصال PDF بهوية البراند وميزة إيصال الهدايا بدون أسعار.',
        },
        {
          image: '/images/landing/scene-fashion.jpg',
          pill: 'متاجر الملابس والأزياء',
          title: 'عروض موسمية بضغطة واحدة ومرتجعات سهلة',
          desc: 'فعّل خصومات الـ Sale من الداشبورد لتظهر فوراً في السكانر والـ POS، مع استبدال ومرتجع محمي بـ PIN المدير وQR الفاتورة.',
        },
      ],
    },
    how: {
      eyebrow: 'فلو الكاشير خطوة بخطوة (POS)',
      title: 'من دخول الكاشير لريسيت بدون ورق في ثواني.',
      steps: [
        {
          num: '01',
          title: 'دخول الكاشير بالـ PIN',
          desc: 'كل كاشير يفتح شفته برقم PIN خاص على تابلت واحد كبير — مع متابعة الورديات والصلاحيات تلقائياً.',
        },
        {
          num: '02',
          title: 'إضافة المنتجات بالعروض والضرائب',
          desc: 'امسح الباركود أو اختار المنتج بلمسة. العروض الفعّالة والضرائب وتعليق الفواتير وحماية المخزون بتشتغل أوتوماتيك.',
        },
        {
          num: '03',
          title: 'دفع سريع أونلاين أو أوفلاين',
          desc: 'اقبل كاش، كارد، إنستاباي أو دفع مقسّم في ثانية — نقطة البيع شغالة حتى لو النت فصل وبتتزامن تلقائياً.',
        },
        {
          num: '04',
          title: 'ريسيت NFC أو واتساب PDF فوراً',
          desc: 'صفر ورق حراري. العميل يلمس الـ NFC أو توصله الفاتورة PDF على واتساب مع خصم المخزون وحفظ العميل في الـ CRM.',
        },
      ],
      trust: [
        { icon: Monitor, text: 'شغال على تابلت واحد كبير بدون زحمة أجهزة' },
        { icon: RefreshCw, text: 'مزامنة تلقائية بين الأوفلاين والسحابة' },
        { icon: Leaf, text: '100% بدون ورق ولا طابعة حرارية' },
      ],
    },
    pricing: {
      eyebrow: 'باقات اشتراك بسيطة وواضحة',
      title: 'ابدأ مجاناً لمدة 30 يوم.',
      sub: 'جرّب منظومة Green Scan الكاملة بدون ورق في متجرك بدون بطاقة بنكية — واختار الباقة المناسبة وقت ما تحب.',
      trialPill: 'تجربة مجانية 30 يوم على كل الباقات',
      monthly: 'شهري',
      yearly: 'سنوي',
      saveBadge: 'وفّر 20%',
      perMonth: '/ شهرياً',
      trialNote: 'مجاني لمدة 30 يوم · إلغاء في أي وقت',
      cta: 'ابدأ تجربة 30 يوم مجاناً',
      popularBadge: 'الأكثر اختياراً',
      plans: [
        {
          id: 'starter',
          name: 'البداية (Starter)',
          desc: 'للمتاجر الفردية، البوتيكات، والسوبر ماركت الصغير بدون ورق.',
          monthlyPrice: 299,
          yearlyPrice: 239,
          popular: false,
          features: [
            'فرع واحد + نقطة بيع POS تعمل أوفلاين وأونلاين',
            'فواتير رقمية بلمسة NFC و QR (بدون فاتورة ورق)',
            'حتى 1,000 منتج + سكانر أسعار وعروض حي للعملاء',
            'إدارة العروض والخصومات والضرائب من الداشبورد',
            'مصمم فواتير بهوية متجرك + إيصال الهدايا',
          ],
        },
        {
          id: 'growth',
          name: 'النمو (Growth)',
          desc: 'لمتاجر السوبر ماركت، مستحضرات التجميل والملابس المتنامية.',
          monthlyPrice: 599,
          yearlyPrice: 479,
          popular: true,
          features: [
            'حتى 5 فروع مع QR مستقل وPOS على الموبايل والتابلت',
            'إرسال فواتير PDF تلقائياً على واتساب من رقم متجرك',
            'منتجات غير محدودة + استيراد Excel وحماية المخزون',
            'سجل عملاء CRM + دفع مقسّم (كاش، كارد، إنستاباي)',
            'PIN لكل كاشير + مرتجعات بـ PIN المدير + سجل العمليات',
            'مساعد ذكي AI Copilot وتقارير مبيعات لحظية',
          ],
        },
        {
          id: 'chain',
          name: 'السلاسل الكبرى',
          desc: 'للهايبر ماركت وسلاسل التجزئة الكبيرة.',
          monthlyPrice: 1299,
          yearlyPrice: 1039,
          popular: false,
          features: [
            'عدد فروع ونقاط بيع ورموز QR غير محدود',
            'منظومة NFC وواتساب PDF ومصمم الفواتير الكامل',
            'أدوار وصلاحيات دقيقة للموظفين وتصدير سجل العمليات',
            'مساعدة كاملة في رفع الكتالوج وتجهيز الفروع',
            'مدير حساب خاص ودعم فني أولوية',
          ],
        },
      ],
    },
    finale: {
      pill: '100% بدون ورق · ديمو مجاني 24 ساعة',
      title: 'جاهز تحوّل متجرك لمتجر ذكي 100% بدون ورق؟',
      sub: 'جرّب بوابة التاجر الكاملة ونقطة البيع POS وفواتير NFC وواتساب PDF ببيانات متجرك مجاناً لمدة 24 ساعة — بدون بطاقة بنكية.',
      ctaSignUp: 'ابدأ تجربة ديمو مجانية',
      ctaLogin: 'تسجيل الدخول',
    },
    footer: {
      tagline: 'منظومة متكاملة 100% بدون ورق — نقطة بيع أوفلاين، فواتير NFC وواتساب PDF، وتسوق بدون ستيكرز.',
      pricing: 'الأسعار',
      login: 'تسجيل الدخول',
      signup: 'ابدأ تجربة ديمو مجانية',
      rights: '© 2026 Green Scan. جميع الحقوق محفوظة.',
    },
  },
} as const

export function GreenScanLandingPage() {
  const { dir, setDir } = useDirection()

  const lang: Lang = dir === 'rtl' ? 'ar' : 'en'
  const toggleLang = () => {
    const next: Lang = lang === 'en' ? 'ar' : 'en'
    setDir(next === 'ar' ? 'rtl' : 'ltr')
    setCookie('app_language', next, 60 * 60 * 24 * 365)
    document.documentElement.lang = next
  }

  const [activeSceneIdx, setActiveSceneIdx] = React.useState(0)
  const [scrolled, setScrolled] = React.useState(false)

  const t = copy[lang]
  const isRtl = lang === 'ar'
  const currentScene = HERO_STORY_SCENES[activeSceneIdx]

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  React.useEffect(() => {
    const interval = setInterval(() => {
      setActiveSceneIdx((idx) => (idx + 1) % HERO_STORY_SCENES.length)
    }, SCENE_DURATION_MS)
    return () => clearInterval(interval)
  }, [])

  const handleSelectScene = (idx: number) => {
    setActiveSceneIdx(idx)
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        fontFamily: APPLE_FONT_STACK,
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
      }}
      className='min-h-screen w-full bg-white text-[#111111] selection:bg-[#00D632]/25 selection:text-black overflow-x-hidden'
    >
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TELDA-STYLE ULTRA-CLEAN FLAT STICKY HEADER                             */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <header
        className={`sticky top-0 inset-x-0 z-50 transition-all duration-200 ${scrolled
            ? 'bg-white/85 backdrop-blur-xl border-b border-neutral-200/80'
            : 'bg-white border-b border-transparent'
          }`}
      >
        <div className='mx-auto max-w-[1200px] h-18 sm:h-20 px-5 sm:px-8 flex items-center justify-between gap-4'>
          {/* Telda-inspired Minimalist Brand Mark */}
          <a href='#top' className='flex items-center gap-2.5 group shrink-0'>
            <div className='relative size-9 rounded-[12px] bg-[#111111] flex items-center justify-center transition-transform duration-200 group-hover:scale-105'>
              <div className='relative size-4'>
                <span className='absolute top-0 left-0 w-1.5 h-1.5 border-t-[1.8px] border-l-[1.8px] border-[#00D632] rounded-tl-[2px]' />
                <span className='absolute top-0 right-0 w-1.5 h-1.5 border-t-[1.8px] border-r-[1.8px] border-[#00D632] rounded-tr-[2px]' />
                <span className='absolute bottom-0 left-0 w-1.5 h-1.5 border-b-[1.8px] border-l-[1.8px] border-[#00D632] rounded-bl-[2px]' />
                <span className='absolute bottom-0 right-0 w-1.5 h-1.5 border-b-[1.8px] border-r-[1.8px] border-[#00D632] rounded-br-[2px]' />
                <span className='absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.8px] rounded-full bg-[#00D632]' />
              </div>
            </div>
            <span className='text-[19px] font-extrabold tracking-tight text-[#111111]'>
              green scan<span className='text-[#00D632]'>.</span>
            </span>
          </a>

          {/* Center Minimal Navigation */}
          <nav className='hidden md:flex items-center gap-7'>
            {[
              { href: '#paperless', label: t.nav.paperless },
              { href: '#features', label: t.nav.features },
              { href: '#stores', label: t.nav.stores },
              { href: '#how', label: t.nav.how },
              { href: '#pricing', label: t.nav.pricing },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className='text-[14px] font-medium text-neutral-500 hover:text-[#111111] transition-colors'
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Actions: Language + Log in + Sign up */}
          <div className='flex items-center gap-2 sm:gap-3 shrink-0'>
            <button
              type='button'
              onClick={toggleLang}
              className='inline-flex items-center gap-1.5 h-9 px-2.5 rounded-full text-xs font-semibold text-neutral-500 hover:text-[#111111] hover:bg-neutral-100 transition-colors cursor-pointer'
              title='Switch Language'
            >
              <Globe className='size-3.5' />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>

            <Link
              to='/sign-in'
              className='inline-flex items-center h-9 px-3.5 rounded-full text-[13px] font-semibold text-[#111111] hover:bg-neutral-100 transition-colors'
            >
              {t.nav.login}
            </Link>

            <Link
              to='/sign-up'
              className='inline-flex items-center justify-center h-10 px-5 rounded-full bg-[#111111] hover:bg-neutral-800 text-white text-[13px] font-semibold transition-all active:scale-95'
            >
              {t.nav.signup}
            </Link>
          </div>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 1: TELDA-STYLE CENTERED EDITORIAL HERO + WIDE CINEMATIC STAGE  */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <section id='top' className='bg-white pt-10 pb-20 sm:pt-16 sm:pb-28'>
        <div className='mx-auto max-w-[1200px] px-5 sm:px-8'>
          {/* Centered Telda-Style Copy Stack */}
          <div className='max-w-3xl mx-auto text-center space-y-6'>
            <div className='inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F5F5F7] text-xs font-semibold text-neutral-700'>
              <span className='size-2 rounded-full bg-[#00D632]' />
              <span>{t.hero.pill}</span>
            </div>

            <h1
              className={`font-extrabold text-[#111111] ${isRtl
                  ? 'text-5xl sm:text-6xl lg:text-[72px] leading-[1.15] tracking-[-0.02em]'
                  : 'text-5xl sm:text-7xl lg:text-[78px] leading-[1.02] tracking-[-0.045em]'
                }`}
            >
              <span className='block'>{t.hero.title1}</span>
              <span className='block text-neutral-400'>{t.hero.title2}</span>
            </h1>

            <p className='text-base sm:text-[19px] font-normal text-neutral-500 max-w-2xl mx-auto leading-relaxed'>
              {t.hero.sub}
            </p>

            {/* Clean Centered Telda Pills */}
            <div className='flex flex-wrap items-center justify-center gap-3 pt-2'>
              <Link
                to='/sign-up'
                className='inline-flex items-center justify-center gap-2 h-13 px-8 rounded-full bg-[#111111] hover:bg-neutral-800 text-white text-[15px] font-semibold transition-all hover:scale-[1.02] active:scale-95'
              >
                <span>{t.hero.ctaTrial}</span>
                <ArrowRight className={`size-4 text-[#00D632] ${isRtl ? 'rotate-180' : ''}`} />
              </Link>

              <Link
                to='/sign-in'
                className='inline-flex items-center justify-center h-13 px-8 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111111] text-[15px] font-semibold transition-colors'
              >
                {t.hero.ctaLogin}
              </Link>
            </div>

            {/* Key Platform Highlight Chips */}
            <div className='flex flex-wrap items-center justify-center gap-2 pt-3'>
              {t.hero.highlights.map((hl, idx) => {
                const HIcon = hl.icon
                return (
                  <span
                    key={idx}
                    className='inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F7F5] border border-neutral-200/80 text-xs font-bold text-[#111111]'
                  >
                    <HIcon
                      className={`size-3.5 text-[#00a827] ${'rotate' in hl && hl.rotate ? 'rotate-90' : ''}`}
                    />
                    <span>{hl.text}</span>
                  </span>
                )
              })}
            </div>
          </div>

          {/* ── Wide Telda-Style Rounded Visual Showcase Stage (All 5 Real-Life Scenes!) ── */}
          <div className='mt-12 sm:mt-16 rounded-[36px] bg-[#F5F5F7] p-3 sm:p-4 border border-neutral-200/70'>
            <div className='grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch'>
              {/* Wide Real-Life Cinematic Story Reel (8 cols — huge commanding hero stage!) */}
              <div className='lg:col-span-8 relative h-[440px] sm:h-[540px] lg:h-[580px] rounded-[28px] overflow-hidden bg-[#111111] select-none'>
                {HERO_STORY_SCENES.map((scene, idx) => {
                  const isActive = idx === activeSceneIdx
                  return (
                    <img
                      key={scene.id}
                      src={scene.image}
                      alt={isRtl ? scene.titleAr : scene.titleEn}
                      className={`absolute inset-0 size-full object-cover object-center transition-opacity duration-700 ease-out ${isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                        }`}
                      style={{
                        transform: isActive ? 'scale(1.06)' : 'scale(1.0)',
                        transitionProperty: 'opacity, transform',
                        transitionDuration: isActive ? '700ms, 5200ms' : '700ms, 700ms',
                        transitionTimingFunction: 'ease-out, linear',
                      }}
                    />
                  )
                })}

                {/* Soft Bottom Editorial Gradient */}
                <div className='pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/88 via-black/45 to-transparent z-10' />

                {/* Bottom Caption */}
                <div className='absolute bottom-6 inset-x-6 z-20 space-y-2.5'>
                  {(() => {
                    const SceneIcon = currentScene.icon
                    return (
                      <div className='inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold backdrop-blur-md bg-[#00D632] text-[#061006]'>
                        <SceneIcon
                          className={`size-3.5 shrink-0 ${currentScene.rotateIcon ? 'rotate-90' : ''}`}
                        />
                        <span>{isRtl ? currentScene.calloutAr : currentScene.calloutEn}</span>
                      </div>
                    )
                  })()}

                  <h2 className='text-2xl sm:text-3xl font-extrabold text-white leading-tight tracking-tight'>
                    {isRtl ? currentScene.titleAr : currentScene.titleEn}
                  </h2>
                  <p className='text-xs sm:text-sm text-white/85 max-w-lg leading-relaxed'>
                    {isRtl ? currentScene.descAr : currentScene.descEn}
                  </p>
                </div>
              </div>

              {/* Right Telda-Style Interactive Story Feed Sidebar (4 cols) */}
              <div className='lg:col-span-4 rounded-[28px] bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 border border-neutral-200/70'>
                <div className='space-y-1'>
                  <p className='text-xs font-semibold text-[#00a827]'>{t.hero.reelLabel}</p>
                  <h3 className='text-lg font-bold text-[#111111]'>{t.hero.liveFeedTitle}</h3>
                  <p className='text-xs text-neutral-500'>{t.hero.liveFeedSub}</p>
                </div>

                {/* 5 Clean Clickable Story Cards (Telda transaction-feed style!) */}
                <div className='space-y-2 flex-1 flex flex-col justify-center'>
                  {HERO_STORY_SCENES.map((scene, idx) => {
                    const isActive = idx === activeSceneIdx
                    return (
                      <button
                        key={scene.id}
                        type='button'
                        onClick={() => handleSelectScene(idx)}
                        className={`w-full p-2.5 rounded-2xl flex items-center gap-3 text-start transition-all cursor-pointer border ${isActive
                            ? 'bg-[#111111] text-white border-[#111111] shadow-md'
                            : 'bg-[#F8F9FA] text-[#111111] border-transparent hover:bg-neutral-100'
                          }`}
                      >
                        <img
                          src={scene.image}
                          alt={isRtl ? scene.chipAr : scene.chipEn}
                          className='size-11 rounded-xl object-cover shrink-0'
                        />
                        <div className='min-w-0 flex-1'>
                          <p className='text-xs font-bold truncate'>
                            {isRtl ? scene.chipAr : scene.chipEn}
                          </p>
                          <p
                            className={`text-[11px] truncate ${isActive ? 'text-neutral-300' : 'text-neutral-500'
                              }`}
                          >
                            {isRtl ? scene.calloutAr : scene.calloutEn}
                          </p>
                        </div>
                        {scene.priceTag ? (
                          <span
                            dir='ltr'
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${isActive
                                ? 'bg-[#00D632] text-[#061006]'
                                : 'bg-[#00D632]/15 text-[#008f20]'
                              }`}
                          >
                            {scene.priceTag}
                          </span>
                        ) : (
                          <span
                            className={`size-2 rounded-full shrink-0 ${isActive ? 'bg-amber-400' : 'bg-neutral-300'
                              }`}
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 2: 100% PAPERLESS RECEIPTS (ZERO PAPER · NFC · WHATSAPP PDF)   */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <PaperlessReceiptSection isRtl={isRtl} />

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 2.2: INTERACTIVE SHOPPING JOURNEY FILM (SHELF TO RECEIPT)      */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <ShoppingJourneyFilm isRtl={isRtl} />

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 2.5: INTERACTIVE SINGLE LARGE TABLET POS (REAL UI SCREENS!)    */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <TabletPosShowcase isRtl={isRtl} />

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 3: COMPLETE MERCHANT ECOSYSTEM FEATURES BENTO SHOWCASE         */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <MerchantFeaturesShowcase isRtl={isRtl} />

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 3.5: OFFERS & WHATSAPP CUSTOMER CAMPAIGNS SHOWCASE             */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <OffersCampaignsShowcase isRtl={isRtl} />

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 4: UNIFIED BEFORE / AFTER — ZERO STICKERS TO INSTANT SCAN      */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <section id='stores' className='bg-white py-24 sm:py-32'>
        <div className='mx-auto max-w-[1200px] px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center'>
          {/* Copy Column */}
          <div className='lg:col-span-6 space-y-6'>
            <span className='inline-block text-xs font-bold uppercase tracking-[0.14em] text-[#00a827]'>
              {t.problem.eyebrow}
            </span>
            <h2
              className={`font-extrabold text-[#111111] ${isRtl
                  ? 'text-3xl sm:text-5xl leading-[1.18]'
                  : 'text-3xl sm:text-5xl leading-[1.06] tracking-[-0.035em]'
                }`}
            >
              {t.problem.title}
            </h2>
            <p className='text-base sm:text-lg text-neutral-500 leading-relaxed'>
              {t.problem.sub}
            </p>

            <ul className='space-y-3.5 pt-2'>
              {t.problem.points.map((pt, idx) => (
                <li
                  key={idx}
                  className='flex items-start gap-3 text-sm sm:text-[15px] font-medium text-[#111111]'
                >
                  <span className='mt-0.5 size-5 rounded-full bg-[#00D632]/15 text-[#009924] flex items-center justify-center shrink-0'>
                    <Check className='size-3 stroke-[3]' />
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 2-Photo Before vs. After Collage (1 Problem Photo + 1 Solution Photo) */}
          <div className='lg:col-span-6 grid grid-cols-2 gap-4'>
            {/* Problem Photo */}
            <div className='relative rounded-[28px] overflow-hidden h-[340px] sm:h-[420px] shadow-md group'>
              <img
                src='/images/landing/scene-missing-price.jpg'
                alt={t.problem.img1Label}
                className='size-full object-cover transition-transform duration-700 group-hover:scale-105'
              />
              <div className='absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent' />
              <div className='absolute bottom-4 inset-x-4'>
                <span className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/92 text-[#111111] text-[11px] font-bold shadow-sm max-w-full'>
                  <AlertCircle className='size-3.5 text-amber-500 shrink-0' />
                  <span className='truncate'>{t.problem.img1Label}</span>
                </span>
              </div>
            </div>

            {/* Solution Photo */}
            <div className='relative rounded-[28px] overflow-hidden h-[340px] sm:h-[420px] shadow-lg sm:mt-8 ring-2 ring-[#00D632]/40 group'>
              <img
                src='/images/landing/scene-green-scan.jpg'
                alt={t.problem.img2Label}
                className='size-full object-cover transition-transform duration-700 group-hover:scale-105'
              />
              <div className='absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent' />
              <div className='absolute bottom-4 inset-x-4'>
                <span className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#00D632] text-[#061006] text-[11px] font-extrabold shadow-sm max-w-full'>
                  <ScanLine className='size-3.5 shrink-0' />
                  <span className='truncate'>{t.problem.img2Label}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 4: HOW IT WORKS (Clean Telda Modular Container)                */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <section id='how' className='bg-white pb-24 sm:pb-32'>
        <div className='mx-auto max-w-[1200px] px-5 sm:px-8'>
          <div className='rounded-[40px] bg-[#F5F5F7] p-7 sm:p-12 lg:p-14 space-y-12'>
            <div className='max-w-xl space-y-2.5'>
              <span className='text-xs font-bold uppercase tracking-[0.14em] text-[#00a827]'>
                {t.how.eyebrow}
              </span>
              <h2
                className={`font-extrabold text-[#111111] ${isRtl
                    ? 'text-3xl sm:text-5xl leading-[1.18]'
                    : 'text-3xl sm:text-5xl leading-[1.06] tracking-[-0.035em]'
                  }`}
              >
                {t.how.title}
              </h2>
            </div>

            <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5'>
              {t.how.steps.map((step, idx) => {
                const Icon =
                  idx === 0 ? KeyRound : idx === 1 ? Monitor : idx === 2 ? CreditCard : Wifi
                return (
                  <div
                    key={step.num}
                    className='rounded-[28px] bg-white p-6 sm:p-7 border border-neutral-200/70 space-y-4'
                  >
                    <div className='flex items-center justify-between'>
                      <div className='size-11 rounded-2xl bg-[#111111] text-[#00D632] flex items-center justify-center'>
                        <Icon className={`size-5 ${idx === 3 ? 'rotate-90' : ''}`} />
                      </div>
                      <span className='text-2xl font-extrabold text-neutral-200 tabular-nums'>
                        {step.num}
                      </span>
                    </div>
                    <h3 className='text-lg font-bold text-[#111111]'>{step.title}</h3>
                    <p className='text-sm text-neutral-500 leading-relaxed'>{step.desc}</p>
                  </div>
                )
              })}
            </div>

            <div className='flex flex-wrap items-center gap-4 pt-2 border-t border-neutral-200/80'>
              {t.how.trust.map((item, idx) => {
                const Icon = item.icon
                return (
                  <div
                    key={idx}
                    className='inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-neutral-200/70 text-xs font-semibold text-[#111111]'
                  >
                    <Icon className='size-3.5 text-[#00a827]' />
                    <span>{item.text}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 5: INTERACTIVE GUESS-THE-PRICE REVEAL (500 LE + 1 LE/RECEIPT)  */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <InteractivePricingSection isRtl={isRtl} />

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SECTION 6: TELDA-STYLE MINIMALIST CLOSING BANNER                       */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <section className='bg-white py-20 sm:py-24 px-5 sm:px-8'>
        <div className='mx-auto max-w-[1200px] rounded-[40px] bg-[#111111] text-white px-6 py-16 sm:px-14 sm:py-20 text-center space-y-6'>
          <span className='inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 text-[#00D632] text-xs font-semibold'>
            <Gift className='size-3.5' />
            <span>{t.finale.pill}</span>
          </span>

          <h2
            className={`font-extrabold text-white max-w-3xl mx-auto ${isRtl
                ? 'text-4xl sm:text-5xl leading-[1.18]'
                : 'text-4xl sm:text-6xl leading-[1.04] tracking-[-0.035em]'
              }`}
          >
            {t.finale.title}
          </h2>

          <p className='text-base sm:text-lg text-neutral-400 max-w-xl mx-auto leading-relaxed'>
            {t.finale.sub}
          </p>

          <div className='flex flex-wrap items-center justify-center gap-3 pt-2'>
            <Link
              to='/sign-up'
              className='inline-flex items-center gap-2 h-13 px-8 rounded-full bg-[#00D632] hover:bg-[#19e848] text-[#061006] text-[15px] font-bold transition-all active:scale-95'
            >
              <span>{t.finale.ctaSignUp}</span>
              <ArrowRight className={`size-4 ${isRtl ? 'rotate-180' : ''}`} />
            </Link>

            <Link
              to='/sign-in'
              className='inline-flex items-center justify-center h-13 px-8 rounded-full bg-white/10 hover:bg-white/15 text-white text-[15px] font-semibold transition-colors'
            >
              {t.finale.ctaLogin}
            </Link>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* TELDA-STYLE CRISP MINIMALIST WHITE FOOTER                              */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      <footer className='bg-white border-t border-neutral-200/80 py-12'>
        <div className='mx-auto max-w-[1200px] px-5 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6'>
          <div className='space-y-1.5'>
            <span className='text-lg font-extrabold tracking-tight text-[#111111]'>
              green scan<span className='text-[#00D632]'>.</span>
            </span>
            <p className='text-xs text-neutral-500 max-w-sm'>{t.footer.tagline}</p>
          </div>

          <div className='flex flex-wrap items-center gap-6 text-xs font-semibold text-neutral-600'>
            <a href='#pricing' className='hover:text-[#111111] transition-colors'>
              {t.footer.pricing}
            </a>
            <Link to='/sign-in' className='hover:text-[#111111] transition-colors'>
              {t.footer.login}
            </Link>
            <Link to='/sign-up' className='hover:text-[#111111] transition-colors'>
              {t.footer.signup}
            </Link>
          </div>
        </div>

        <div className='mx-auto max-w-[1200px] px-5 sm:px-8 mt-8 pt-6 border-t border-neutral-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-neutral-400 font-medium'>
          <span>{t.footer.rights}</span>
          <button
            type='button'
            onClick={toggleLang}
            className='inline-flex items-center gap-1.5 text-neutral-600 hover:text-[#111111] transition-colors cursor-pointer font-semibold'
          >
            <Globe className='size-3.5' />
            <span>{lang === 'en' ? 'التبديل إلى العربية' : 'Switch to English'}</span>
          </button>
        </div>
      </footer>
    </div>
  )
}
