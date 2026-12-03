import * as React from 'react'
import {
  Search,
  Wifi,
  WifiOff,
  PauseCircle,
  RotateCcw,
  Plus,
  Minus,
  BadgePercent,
  Banknote,
  CreditCard,
  Zap,
  MessageCircle,
  QrCode,
  Download,
  Lock,
  Check,
  CheckCheck,
  Gift,
  Sparkles,
  Delete,
  Volume2,
  VolumeX,
  ArrowLeft,
  Loader2,
  MousePointerClick,
} from 'lucide-react'
import { generateInvoicePdfBase64 } from '@/lib/invoice-pdf'
import type { Invoice } from '@/types/saas'

interface TabletPosShowcaseProps {
  isRtl: boolean
}

type TabletScreenId = 'catalog' | 'checkout' | 'receipt' | 'pin'
type DemoPaymentMethod = 'CASH' | 'CARD' | 'INSTAPAY' | 'SPLIT'

interface DemoProduct {
  id: string
  category: 'tech' | 'lifestyle'
  nameAr: string
  nameEn: string
  barcode: string
  price: number
  offer: number
  offerTitleAr: string
  offerTitleEn: string
  initialStock: number
  img: string
}

interface DemoReceipt {
  invoiceNumber: string
  issuedAt: string
  cashierName: string
  paymentMethod: DemoPaymentMethod
  referenceNumber: string
  customerPhone: string
  isOffline: boolean
  grossSubtotal: number
  discountTotal: number
  grandTotal: number
  items: {
    id: string
    nameAr: string
    nameEn: string
    barcode: string
    qty: number
    originalUnit: number
    discountedUnit: number
    offer: number
    offerTitleAr: string
    offerTitleEn: string
    lineOriginal: number
    lineNet: number
    lineSaved: number
  }[]
}

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: 'p1',
    category: 'tech',
    nameAr: 'سماعة ستوديو لاسلكية',
    nameEn: 'Studio Wireless Headphones',
    barcode: '622100101',
    price: 1850,
    offer: 15,
    offerTitleAr: 'عرض الشتاء',
    offerTitleEn: 'Winter Offer',
    initialStock: 14,
    img: '/products/pin-2-406731410121709327.jpg',
  },
  {
    id: 'p2',
    category: 'lifestyle',
    nameAr: 'سنيكرز دنيم كلاسيك',
    nameEn: 'Denim Classic Sneakers',
    barcode: '622100102',
    price: 2450,
    offer: 0,
    offerTitleAr: '',
    offerTitleEn: '',
    initialStock: 11,
    img: '/products/pin-7-1107885577094288768.jpg',
  },
  {
    id: 'p3',
    category: 'lifestyle',
    nameAr: 'معقم ساندستون محمول',
    nameEn: 'Sandstone Pocket Mist',
    barcode: '622100103',
    price: 340,
    offer: 10,
    offerTitleAr: 'خصم خاص',
    offerTitleEn: 'Special Sale',
    initialStock: 24,
    img: '/products/pin-3-557320522660734411.jpg',
  },
  {
    id: 'p4',
    category: 'lifestyle',
    nameAr: 'منظف عضوي طبيعي 2.2 لتر',
    nameEn: 'Organic Forest Detergent',
    barcode: '622100104',
    price: 295,
    offer: 0,
    offerTitleAr: '',
    offerTitleEn: '',
    initialStock: 19,
    img: '/products/pin-1-1071223461402700961.jpg',
  },
  {
    id: 'p5',
    category: 'tech',
    nameAr: 'ميني ثلاجة كراونفول',
    nameEn: 'Crownful Mini Fridge',
    barcode: '622100105',
    price: 3200,
    offer: 20,
    offerTitleAr: 'عرض اليوم',
    offerTitleEn: 'Daily Deal',
    initialStock: 5,
    img: '/products/pin-5-474566879505248929.jpg',
  },
  {
    id: 'p6',
    category: 'tech',
    nameAr: 'فرن ذكي ستانلس',
    nameEn: 'Smart Countertop Oven',
    barcode: '622100106',
    price: 4900,
    offer: 0,
    offerTitleAr: '',
    offerTitleEn: '',
    initialStock: 7,
    img: '/products/pin-6-734227545548314302.jpg',
  },
]

const DEMO_CASHIERS = [
  { id: 'c1', init: 'M', nameAr: 'محمد', nameEn: 'Mohamed' },
  { id: 'c2', init: 'S', nameAr: 'سارة', nameEn: 'Sara' },
  { id: 'c3', init: 'K', nameAr: 'كريم', nameEn: 'Karim' },
]

// Cached preloaded audio for instant zero-latency real cash register SFX
let demoCashAudio: HTMLAudioElement | null = null
function getDemoCashAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!demoCashAudio) {
    demoCashAudio = new Audio('/sounds/payment-success.m4a')
    demoCashAudio.preload = 'auto'
    demoCashAudio.volume = 1.0
  }
  return demoCashAudio
}

function playFallbackCashBell() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const now = ctx.currentTime
    for (const p of [
      { freq: 1567.98, vol: 0.16, dur: 0.7 },
      { freq: 2093.0, vol: 0.24, dur: 0.9 },
      { freq: 4186.01, vol: 0.12, dur: 0.45 },
    ]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(p.freq, now + 0.05)
      gain.gain.setValueAtTime(0.001, now + 0.05)
      gain.gain.exponentialRampToValueAtTime(p.vol, now + 0.055)
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.05 + p.dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + 0.05)
      osc.stop(now + 0.08 + p.dur)
    }
  } catch {}
}

function playDemoCashSound(enabled: boolean) {
  if (!enabled) return
  try {
    const audio = getDemoCashAudio()
    if (!audio) {
      playFallbackCashBell()
      return
    }
    audio.currentTime = 0
    const p = audio.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => playFallbackCashBell())
    }
  } catch {
    playFallbackCashBell()
  }
}

function playDemoBeep(enabled: boolean, type: 'scan' | 'tap' = 'scan') {
  if (!enabled) return
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(type === 'scan' ? 1180 : 720, ctx.currentTime)
    gain.gain.setValueAtTime(type === 'scan' ? 0.07 : 0.04, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + (type === 'scan' ? 0.085 : 0.045))
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.09)
  } catch {}
}

function r2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function TabletPosShowcase({ isRtl }: TabletPosShowcaseProps) {
  const [screen, setScreen] = React.useState<TabletScreenId>('pin')
  const [soundEnabled, setSoundEnabled] = React.useState(true)
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | 'tech' | 'lifestyle'>('all')
  const [searchQuery, setSearchQuery] = React.useState('')

  // Live stock & cart state
  const [stocks, setStocks] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(DEMO_PRODUCTS.map((p) => [p.id, p.initialStock]))
  )
  const [cart, setCart] = React.useState<Record<string, number>>({ p1: 1, p3: 2 })
  const [heldCart, setHeldCart] = React.useState<Record<string, number> | null>(null)

  // Offline demo state
  const [offlineMode, setOfflineMode] = React.useState(false)
  const [offlineQueuedCount, setOfflineQueuedCount] = React.useState(0)

  // Checkout state
  const [paymentMethod, setPaymentMethod] = React.useState<DemoPaymentMethod>('INSTAPAY')
  const [cashTendered, setCashTendered] = React.useState<string>('')
  const [refNumber, setRefNumber] = React.useState('IPN-90482173')
  const [customerPhone, setCustomerPhone] = React.useState('01001234821')
  const [autoWhatsApp, setAutoWhatsApp] = React.useState(true)
  const [showSuccessAnim, setShowSuccessAnim] = React.useState(false)
  const checkoutTimerRef = React.useRef<number | null>(null)

  // Receipt state
  const [invoiceSeq, setInvoiceSeq] = React.useState(84)
  const [lastReceipt, setLastReceipt] = React.useState<DemoReceipt | null>(null)
  const [giftMode, setGiftMode] = React.useState(false)
  const [nfcTapped, setNfcTapped] = React.useState(false)
  const [waSent, setWaSent] = React.useState(false)
  const [isDownloadingPdf, setIsDownloadingPdf] = React.useState(false)

  // Cashier PIN state
  const [activeCashierId, setActiveCashierId] = React.useState('c1')
  const [selectedPinCashierId, setSelectedPinCashierId] = React.useState('c1')
  const [pinDigits, setPinDigits] = React.useState('')
  const [pinError, setPinError] = React.useState(false)

  // Live feedback toast inside the POS frame
  const [miniToast, setMiniToast] = React.useState<string | null>(null)
  const toastTimerRef = React.useRef<number | null>(null)

  const showNotice = React.useCallback((msg: string) => {
    setMiniToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setMiniToast(null), 2400)
  }, [])

  React.useEffect(() => {
    getDemoCashAudio()?.load()
    return () => {
      if (checkoutTimerRef.current) window.clearTimeout(checkoutTimerRef.current)
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  const activeCashier = DEMO_CASHIERS.find((c) => c.id === activeCashierId) || DEMO_CASHIERS[0]

  // Compute cart lines & totals dynamically
  const cartLines = React.useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const prod = DEMO_PRODUCTS.find((p) => p.id === id)
        if (!prod) return null
        const discountedUnit =
          prod.offer > 0 ? r2(prod.price * (1 - prod.offer / 100)) : prod.price
        const lineOriginal = r2(prod.price * qty)
        const lineNet = r2(discountedUnit * qty)
        const lineSaved = r2(Math.max(0, lineOriginal - lineNet))
        return {
          prod,
          qty,
          originalUnit: prod.price,
          discountedUnit,
          lineOriginal,
          lineNet,
          lineSaved,
        }
      })
      .filter(Boolean) as {
      prod: DemoProduct
      qty: number
      originalUnit: number
      discountedUnit: number
      lineOriginal: number
      lineNet: number
      lineSaved: number
    }[]
  }, [cart])

  const totalItemCount = cartLines.reduce((acc, l) => acc + l.qty, 0)
  const grossSubtotal = r2(cartLines.reduce((acc, l) => acc + l.lineOriginal, 0))
  const discountTotal = r2(cartLines.reduce((acc, l) => acc + l.lineSaved, 0))
  const grandTotal = r2(cartLines.reduce((acc, l) => acc + l.lineNet, 0))

  // Filtered products
  const filteredProducts = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return DEMO_PRODUCTS.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false
      if (!q) return true
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.includes(q)
      )
    })
  }, [categoryFilter, searchQuery])

  // Cart Actions
  const handleAddProduct = (prod: DemoProduct) => {
    const currentQty = cart[prod.id] || 0
    const maxStock = stocks[prod.id] ?? prod.initialStock
    if (currentQty >= maxStock) {
      showNotice(
        isRtl
          ? `وصلت للحد الأقصى للمخزون من "${prod.nameAr}" (${maxStock})`
          : `Max stock reached for "${prod.nameEn}" (${maxStock})`
      )
      return
    }
    playDemoBeep(soundEnabled, 'scan')
    setCart((prev) => ({ ...prev, [prod.id]: (prev[prod.id] || 0) + 1 }))
  }

  const handleStepQty = (prodId: string, delta: number) => {
    const prod = DEMO_PRODUCTS.find((p) => p.id === prodId)
    if (!prod) return
    const currentQty = cart[prodId] || 0
    const nextQty = currentQty + delta
    const maxStock = stocks[prodId] ?? prod.initialStock
    if (nextQty > maxStock) {
      showNotice(isRtl ? `المتاح بالمخزن ${maxStock} فقط` : `Only ${maxStock} left in stock`)
      return
    }
    playDemoBeep(soundEnabled, 'tap')
    setCart((prev) => {
      const next = { ...prev }
      if (nextQty <= 0) {
        delete next[prodId]
      } else {
        next[prodId] = nextQty
      }
      return next
    })
  }

  const handleClearCart = () => {
    if (cartLines.length === 0) return
    playDemoBeep(soundEnabled, 'tap')
    setCart({})
    showNotice(isRtl ? 'تم تفريغ السلة' : 'Cart cleared')
  }

  const handleToggleHold = () => {
    if (cartLines.length > 0) {
      playDemoBeep(soundEnabled, 'tap')
      setHeldCart(cart)
      setCart({})
      showNotice(isRtl ? 'تم تعليق الطلب بنجاح — اضغط على أيقونة التعليق لاسترجاعه' : 'Order placed on hold')
    } else if (heldCart) {
      playDemoBeep(soundEnabled, 'scan')
      setCart(heldCart)
      setHeldCart(null)
      showNotice(isRtl ? 'تم استرجاع الطلب المعلق إلى السلة' : 'Held order restored')
    }
  }

  const handleToggleOffline = () => {
    playDemoBeep(soundEnabled, 'tap')
    if (offlineMode) {
      const synced = offlineQueuedCount
      setOfflineMode(false)
      setOfflineQueuedCount(0)
      showNotice(
        synced > 0
          ? isRtl
            ? `تمت المزامنة السحابية لـ ${synced} فاتورة أوفلاين ✓`
            : `Synced ${synced} offline order(s) to cloud ✓`
          : isRtl
            ? 'متصل بالسحابة الآن'
            : 'Back online & synced'
      )
    } else {
      setOfflineMode(true)
      showNotice(
        isRtl
          ? 'وضع الأوفلاين مفعّل — جرّب إتمام طلب بدون إنترنت!'
          : 'Offline mode active — try completing a sale offline!'
      )
    }
  }

  const handleOpenCheckout = () => {
    if (cartLines.length === 0) {
      showNotice(isRtl ? 'أضف منتجاً واحداً على الأقل أولاً' : 'Add at least one item first')
      return
    }
    playDemoBeep(soundEnabled, 'tap')
    setCashTendered(grandTotal.toFixed(2))
    setShowSuccessAnim(false)
    setScreen('checkout')
  }

  const handleConfirmPayment = () => {
    if (cartLines.length === 0 || showSuccessAnim) return

    // 1. Play real cash register sound!
    playDemoCashSound(soundEnabled)
    setShowSuccessAnim(true)

    const nextNum = invoiceSeq + 1
    setInvoiceSeq(nextNum)
    const invNum = `${offlineMode ? 'OFF' : 'INV'}-2026-${String(nextNum).padStart(4, '0')}`

    const createdReceipt: DemoReceipt = {
      invoiceNumber: invNum,
      issuedAt: new Date().toLocaleTimeString(isRtl ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      cashierName: isRtl ? activeCashier.nameAr : activeCashier.nameEn,
      paymentMethod,
      referenceNumber:
        paymentMethod === 'CARD' || paymentMethod === 'INSTAPAY'
          ? refNumber.trim() || 'IPN-90482173'
          : paymentMethod === 'SPLIT'
            ? `Cash ${(grandTotal / 2).toFixed(2)} + InstaPay ${(grandTotal - grandTotal / 2).toFixed(2)}`
            : '',
      customerPhone: customerPhone.trim(),
      isOffline: offlineMode,
      grossSubtotal,
      discountTotal,
      grandTotal,
      items: cartLines.map((l) => ({
        id: l.prod.id,
        nameAr: l.prod.nameAr,
        nameEn: l.prod.nameEn,
        barcode: l.prod.barcode,
        qty: l.qty,
        originalUnit: l.originalUnit,
        discountedUnit: l.discountedUnit,
        offer: l.prod.offer,
        offerTitleAr: l.prod.offerTitleAr,
        offerTitleEn: l.prod.offerTitleEn,
        lineOriginal: l.lineOriginal,
        lineNet: l.lineNet,
        lineSaved: l.lineSaved,
      })),
    }

    // Deduct demo stock live
    setStocks((prev) => {
      const updated = { ...prev }
      for (const l of cartLines) {
        updated[l.prod.id] = Math.max(0, (updated[l.prod.id] ?? l.prod.initialStock) - l.qty)
      }
      return updated
    })

    if (offlineMode) {
      setOfflineQueuedCount((c) => c + 1)
    }

    setLastReceipt(createdReceipt)
    setGiftMode(false)
    setNfcTapped(false)
    setWaSent(autoWhatsApp && !offlineMode && Boolean(customerPhone.trim()))

    // Smoothly transition to the Paperless Receipt after the Success animation plays
    if (checkoutTimerRef.current) window.clearTimeout(checkoutTimerRef.current)
    checkoutTimerRef.current = window.setTimeout(() => {
      setShowSuccessAnim(false)
      setCart({})
      setScreen('receipt')
    }, 1500)
  }

  const handlePinKey = (key: string) => {
    playDemoBeep(soundEnabled, 'tap')
    setPinError(false)
    if (key === 'C') {
      setPinDigits('')
      return
    }
    if (key === 'DEL') {
      setPinDigits((p) => p.slice(0, -1))
      return
    }
    if (pinDigits.length >= 4) return
    const next = pinDigits + key
    setPinDigits(next)
    if (next.length === 4) {
      if (next === '1234') {
        playDemoBeep(soundEnabled, 'scan')
        window.setTimeout(() => {
          setActiveCashierId(selectedPinCashierId)
          setPinDigits('')
          setPinError(false)
          setScreen('catalog')
          const chosen = DEMO_CASHIERS.find((c) => c.id === selectedPinCashierId) || DEMO_CASHIERS[0]
          showNotice(
            isRtl
              ? `أهلاً ${chosen.nameAr}! ابدأ بإضافة المنتجات للسلة ✓`
              : `Welcome ${chosen.nameEn}! Start adding products ✓`
          )
        }, 220)
      } else {
        setPinError(true)
        showNotice(isRtl ? 'الرمز التجريبي هو 1234 (من 1 لـ 4)' : 'Demo PIN is 1234')
        window.setTimeout(() => {
          setPinDigits('')
        }, 450)
      }
    }
  }

  // Fallback preview receipt if visitor jumps directly to Receipt tab before checking out
  const displayReceipt: DemoReceipt = lastReceipt || {
    invoiceNumber: 'INV-2026-0084',
    issuedAt: '22:15',
    cashierName: isRtl ? activeCashier.nameAr : activeCashier.nameEn,
    paymentMethod: 'INSTAPAY',
    referenceNumber: 'IPN-90482173',
    customerPhone: '01001234821',
    isOffline: false,
    grossSubtotal: 2530,
    discountTotal: 345.5,
    grandTotal: 2184.5,
    items: [
      {
        id: 'p1',
        nameAr: 'سماعة ستوديو لاسلكية',
        nameEn: 'Studio Wireless Headphones',
        barcode: '622100101',
        qty: 1,
        originalUnit: 1850,
        discountedUnit: 1572.5,
        offer: 15,
        offerTitleAr: 'عرض الشتاء',
        offerTitleEn: 'Winter Offer',
        lineOriginal: 1850,
        lineNet: 1572.5,
        lineSaved: 277.5,
      },
      {
        id: 'p3',
        nameAr: 'معقم ساندستون محمول',
        nameEn: 'Sandstone Pocket Mist',
        barcode: '622100103',
        qty: 2,
        originalUnit: 340,
        discountedUnit: 306,
        offer: 10,
        offerTitleAr: 'خصم خاص',
        offerTitleEn: 'Special Sale',
        lineOriginal: 680,
        lineNet: 612,
        lineSaved: 68,
      },
    ],
  }

  const handleDownloadDemoPdf = async () => {
    if (isDownloadingPdf) return
    setIsDownloadingPdf(true)
    try {
      const fakeInvoice: Invoice = {
        id: 'demo-inv',
        invoiceNumber: displayReceipt.invoiceNumber,
        merchantId: 'demo-merchant',
        paymentMethod: displayReceipt.paymentMethod,
        status: 'PAID',
        subtotal: displayReceipt.grossSubtotal,
        discountTotal: displayReceipt.discountTotal,
        taxTotal: 0,
        feesTotal: 0,
        grandTotal: displayReceipt.grandTotal,
        issuedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        notes: displayReceipt.referenceNumber ? `Ref: ${displayReceipt.referenceNumber}` : null,
        items: displayReceipt.items.map((it, idx) => ({
          id: `demo-it-${idx}`,
          invoiceId: 'demo-inv',
          productId: it.id,
          productName: isRtl ? it.nameAr : it.nameEn,
          barcode: it.barcode,
          quantity: it.qty,
          unitPrice: it.discountedUnit,
          totalPrice: it.lineNet,
          createdAt: new Date().toISOString(),
        })),
      }
      const pdfBase64 = await generateInvoicePdfBase64({
        invoice: fakeInvoice,
        merchant: {
          id: 'demo-merchant',
          name: 'Green Scan Demo Store',
          email: 'demo@greenscan.app',
          phone: '+201001234567',
          address: isRtl ? 'المعادي، القاهرة' : 'Maadi, Cairo',
          merchantTypeId: 't1',
          currencyId: 'c1',
          status: 'Active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        branch: {
          id: 'demo-branch',
          merchantId: 'demo-merchant',
          name: isRtl ? 'فرع المعادي' : 'Maadi Branch',
          address: isRtl ? 'شارع 9، المعادي' : 'Road 9, Maadi',
          qrToken: 'demo',
          qrStatus: 'Active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        cashierName: displayReceipt.cashierName,
        lang: isRtl ? 'ar' : 'en',
        isGiftReceipt: giftMode,
      })

      const binary = atob(pdfBase64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }
      const blob = new Blob([bytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${displayReceipt.invoiceNumber}${giftMode ? '-gift' : ''}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1500)
      showNotice(isRtl ? 'تم تحميل ملف الفاتورة PDF بنجاح ✓' : 'Demo PDF receipt downloaded ✓')
    } catch {
      showNotice(isRtl ? 'تعذر تحميل الـ PDF' : 'Could not download PDF')
    } finally {
      setIsDownloadingPdf(false)
    }
  }

  const numericTendered = parseFloat(cashTendered) || 0
  const changeDue = Math.max(0, r2(numericTendered - grandTotal))

  const screens: {
    id: TabletScreenId
    labelAr: string
    labelEn: string
    descAr: string
    descEn: string
  }[] = [
    {
      id: 'pin',
      labelAr: '1. دخول الكاشير (1234)',
      labelEn: '1. Cashier PIN (1234)',
      descAr: 'ابدأ بإدخال الباس من 1 لـ 4',
      descEn: 'Start with PIN 1234',
    },
    {
      id: 'catalog',
      labelAr: '2. الكتالوج والسلة',
      labelEn: '2. Catalog & Cart',
      descAr: 'اضغط على أي منتج لإضافته',
      descEn: 'Click products to add to cart',
    },
    {
      id: 'checkout',
      labelAr: '3. الدفع وصوت الكاش',
      labelEn: '3. Checkout & Cash SFX',
      descAr: 'ادفع واسمع صوت الكاشير',
      descEn: 'Pay & hear real cash sound',
    },
    {
      id: 'receipt',
      labelAr: '4. الريسيت الرقمي (PDF)',
      labelEn: '4. Paperless Receipt',
      descAr: 'NFC · واتساب · تحميل PDF',
      descEn: 'NFC · WhatsApp · Real PDF',
    },
  ]

  return (
    <section id='tablet-pos' className='bg-white py-20 sm:py-28 px-5 sm:px-8'>
      <style>{`
        @keyframes tabletCheckDraw {
          0% { stroke-dashoffset: 1; opacity: 0; }
          15% { opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 1; }
        }
        @keyframes demoNfcRing {
          0% { transform: scale(0.8); opacity: 0.85; }
          100% { transform: scale(1.9); opacity: 0; }
        }
        .tablet-check-path {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: tabletCheckDraw 0.6s cubic-bezier(0.65, 0, 0.35, 1) 0.08s forwards;
        }
      `}</style>

      <div className='mx-auto max-w-[1200px]'>
        {/* Section Heading + Clear Interactive Live Demo Invitation */}
        <div className='max-w-3xl mx-auto text-center space-y-4 mb-8'>
          <div className='inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#00D632]/15 border border-[#00D632]/30 text-xs font-extrabold text-[#061006]'>
            <span className='size-2 rounded-full bg-[#00D632] animate-ping' />
            <MousePointerClick className='size-3.5 text-[#009924]' />
            <span>
              {isRtl
                ? 'تجربة تفاعلية حية بالصوت 🔊 — جرّب بنفسك الآن!'
                : 'Live Interactive Demo with Sound 🔊 — Try it yourself!'}
            </span>
          </div>

          <h2
            className={`font-extrabold text-[#111111] ${
              isRtl
                ? 'text-3xl sm:text-5xl leading-[1.18]'
                : 'text-3xl sm:text-5xl leading-[1.06] tracking-[-0.035em]'
            }`}
          >
            {isRtl ? (
              <>
                كل نقطة البيع على <span className='text-[#00a827]'>تابلت واحد كبير.</span>
              </>
            ) : (
              <>
                Your entire POS on <span className='text-[#00a827]'>one large tablet.</span>
              </>
            )}
          </h2>

          <p className='text-sm sm:text-base text-neutral-500 max-w-2xl mx-auto leading-relaxed'>
            {isRtl
              ? 'الشاشة دي حقيقية وتفاعلية 100% — اضغط على المنتجات، اعمل أوردر، ادفع واسمع صوت الكاشير، وطلّع فاتورة PDF رقمية حقيقية بنفسك بدون ما تنشئ حساب!'
              : 'This screen is 100% live and interactive — click products, build an order, complete checkout to hear the real cash sound, and generate a real PDF receipt right here!'}
          </p>
        </div>

        {/* Interactive Step Switcher Pills */}
        <div className='flex flex-wrap items-center justify-center gap-2 mb-7'>
          {screens.map((s) => {
            const active = screen === s.id
            return (
              <button
                key={s.id}
                type='button'
                onClick={() => {
                  playDemoBeep(soundEnabled, 'tap')
                  setScreen(s.id)
                  setShowSuccessAnim(false)
                }}
                className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer border text-start ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111] shadow-md'
                    : 'bg-[#F7F7F8] text-[#111111] border-neutral-200/80 hover:bg-neutral-100'
                }`}
              >
                <span className='block'>{isRtl ? s.labelAr : s.labelEn}</span>
                <span
                  className={`block text-[10px] font-medium mt-0.5 ${
                    active ? 'text-[#3EEA85]' : 'text-neutral-500'
                  }`}
                >
                  {isRtl ? s.descAr : s.descEn}
                </span>
              </button>
            )
          })}
        </div>

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* CLEAN RECTANGULAR ROUNDED INTERACTIVE DARK-MODE POS VIEWPORT      */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <div className='mx-auto max-w-[1100px] rounded-[36px] sm:rounded-[44px] bg-[#F5F5F7] p-3 sm:p-4 border border-neutral-200/80'>
          <div className='rounded-[28px] sm:rounded-[34px] bg-[#131314] text-neutral-100 overflow-hidden border border-neutral-800 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.38)] min-h-[580px] sm:min-h-[660px] flex flex-col select-none relative'>
            {/* Floating In-Screen Interactive Toast */}
            {miniToast && (
              <div className='absolute top-16 inset-x-0 z-30 flex justify-center pointer-events-none px-4'>
                <div className='px-4 py-2 rounded-full bg-[#00d632] text-[#061006] text-xs font-black shadow-xl animate-in fade-in slide-in-from-top-2 duration-200'>
                  {miniToast}
                </div>
              </div>
            )}

            {/* ── Real Dark-Mode POS Top Header (Hidden on PIN screen) ── */}
            {screen !== 'pin' && (
              <div className='bg-[#1E1F20] border-b border-neutral-800 px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5 relative z-10'>
                <div className='flex items-center gap-2.5 min-w-0'>
                  <div className='size-8 rounded-xl bg-[#00d632] text-[#061006] flex items-center justify-center font-black text-xs shrink-0 shadow-xs'>
                    GS
                  </div>
                  <div className='min-w-0 flex items-center gap-2'>
                    <span className='text-xs font-black text-white truncate'>BIM</span>
                    <span className='px-2 py-0.5 rounded-full bg-[#00d632]/15 border border-[#00d632]/25 text-[#3EEA85] text-[9.5px] font-bold'>
                      {isRtl ? 'فرع المعادي' : 'Maadi Branch'}
                    </span>
                  </div>
                </div>

                {/* Live Interactive Search Input */}
                <div className='hidden md:flex items-center gap-2 flex-1 max-w-xs h-8 px-3 rounded-xl bg-[#282A2C] border border-neutral-700/70 focus-within:border-[#00d632]'>
                  <Search className='size-3.5 shrink-0 text-neutral-500' />
                  <input
                    type='text'
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      if (screen !== 'catalog') setScreen('catalog')
                    }}
                    placeholder={
                      isRtl ? 'ابحث باسم المنتج أو الباركود...' : 'Search product or barcode...'
                    }
                    className='w-full bg-transparent text-[11px] text-white placeholder:text-neutral-500 outline-none'
                  />
                </div>

                {/* Right Live Interactive Controls */}
                <div className='flex items-center gap-1.5 shrink-0'>
                  {/* Sound Toggle */}
                  <button
                    type='button'
                    onClick={() => {
                      const next = !soundEnabled
                      setSoundEnabled(next)
                      if (next) playDemoBeep(true, 'scan')
                    }}
                    title={isRtl ? 'تشغيل/كتم الصوت' : 'Toggle Sound'}
                    className={`h-7 px-2.5 rounded-full text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer border ${
                      soundEnabled
                        ? 'bg-[#282A2C] text-[#3EEA85] border-neutral-700'
                        : 'bg-[#282A2C] text-neutral-500 border-neutral-800'
                    }`}
                  >
                    {soundEnabled ? <Volume2 className='size-3' /> : <VolumeX className='size-3' />}
                    <span className='hidden sm:inline'>
                      {soundEnabled ? (isRtl ? 'الصوت' : 'SFX') : isRtl ? 'صامت' : 'Muted'}
                    </span>
                  </button>

                  {/* Interactive Online / Offline Toggle */}
                  <button
                    type='button'
                    onClick={handleToggleOffline}
                    title={isRtl ? 'اضغط لتجربة وضع الأوفلاين' : 'Click to toggle Offline mode'}
                    className={`h-7 px-2.5 rounded-full text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer border ${
                      offlineMode
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-[#00d632]/15 text-[#3EEA85] border-[#00d632]/30'
                    }`}
                  >
                    {offlineMode ? (
                      <>
                        <WifiOff className='size-3' />
                        <span>
                          {isRtl
                            ? `أوفلاين${offlineQueuedCount > 0 ? ` (${offlineQueuedCount})` : ''}`
                            : `Offline${offlineQueuedCount > 0 ? ` (${offlineQueuedCount})` : ''}`}
                        </span>
                      </>
                    ) : (
                      <>
                        <Wifi className='size-3' />
                        <span>{isRtl ? 'متصل' : 'Online'}</span>
                      </>
                    )}
                  </button>

                  {/* Held Order Pill */}
                  <button
                    type='button'
                    onClick={handleToggleHold}
                    title={isRtl ? 'تعليق أو استرجاع الطلب' : 'Hold or resume order'}
                    className={`hidden sm:inline-flex h-7 px-2.5 rounded-lg border text-[10px] font-bold items-center gap-1 cursor-pointer transition-colors ${
                      heldCart
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                        : 'bg-[#282A2C] border-neutral-700/70 text-neutral-300 hover:text-white'
                    }`}
                  >
                    <PauseCircle className='size-3' />
                    <span>{heldCart ? 1 : 0}</span>
                  </button>

                  {/* Lock / Switch Cashier PIN */}
                  <button
                    type='button'
                    onClick={() => {
                      playDemoBeep(soundEnabled, 'tap')
                      setPinDigits('')
                      setScreen('pin')
                    }}
                    title={isRtl ? 'تبديل الكاشير بـ PIN' : 'Switch cashier PIN'}
                    className='size-7 rounded-full bg-[#00d632] text-[#061006] text-[10px] font-black flex items-center justify-center cursor-pointer hover:brightness-95 transition-all'
                  >
                    {activeCashier.init}
                  </button>
                </div>
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* SCREEN 1: LIVE INTERACTIVE CATALOG + CART                   */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {screen === 'catalog' && (
              <div
                key='tab-catalog'
                className='flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 p-3.5 sm:p-5 animate-in fade-in duration-200'
              >
                {/* Left Interactive Catalog Grid (7 cols) */}
                <div className='lg:col-span-7 flex flex-col gap-3'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='flex items-center gap-1.5'>
                      {(
                        [
                          { id: 'all', ar: 'الكل (6)', en: 'All (6)' },
                          { id: 'tech', ar: 'إلكترونيات ومنزل', en: 'Tech & Home' },
                          { id: 'lifestyle', ar: 'لايف ستايل وعناية', en: 'Lifestyle' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type='button'
                          onClick={() => {
                            playDemoBeep(soundEnabled, 'tap')
                            setCategoryFilter(cat.id)
                          }}
                          className={`px-3 py-1 rounded-full text-[10.5px] font-bold transition-all cursor-pointer border ${
                            categoryFilter === cat.id
                              ? 'bg-white text-black border-white'
                              : 'bg-[#1E1F20] border-neutral-800 text-neutral-400 hover:text-white'
                          }`}
                        >
                          {isRtl ? cat.ar : cat.en}
                        </button>
                      ))}
                    </div>
                    <span className='text-[10.5px] font-bold text-[#3EEA85] flex items-center gap-1'>
                      <MousePointerClick className='size-3.5' />
                      <span>{isRtl ? 'اضغط على أي منتج لإضافته للسلة' : 'Click any product to add'}</span>
                    </span>
                  </div>

                  <div className='grid grid-cols-2 sm:grid-cols-3 gap-2.5'>
                    {filteredProducts.map((p) => {
                      const discounted =
                        p.offer > 0 ? r2(p.price * (1 - p.offer / 100)) : p.price
                      const qty = cart[p.id] || 0
                      const currentStock = stocks[p.id] ?? p.initialStock
                      const isOut = currentStock === 0

                      return (
                        <button
                          key={p.id}
                          type='button'
                          disabled={isOut}
                          onClick={() => handleAddProduct(p)}
                          className={`group relative rounded-[16px] bg-[#1E1F20] p-2.5 border text-start transition-all active:scale-[0.97] ${
                            isOut
                              ? 'opacity-50 border-neutral-800 cursor-not-allowed'
                              : qty > 0
                                ? 'border-white ring-1 ring-white/90 hover:bg-[#242628] cursor-pointer'
                                : 'border-neutral-800 hover:border-neutral-600 hover:bg-[#242628] cursor-pointer'
                          }`}
                        >
                          {qty > 0 && (
                            <span className='absolute -top-1.5 -end-1.5 z-10 size-5 rounded-full bg-white text-black text-[10px] font-black flex items-center justify-center ring-2 ring-[#131314]'>
                              {qty}
                            </span>
                          )}
                          <div className='relative aspect-square rounded-[11px] overflow-hidden bg-[#282A2C] mb-2'>
                            <img
                              src={p.img}
                              alt={isRtl ? p.nameAr : p.nameEn}
                              className='size-full object-cover object-center transition-transform duration-300 group-hover:scale-105'
                            />
                            <span
                              className={`absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-black text-white backdrop-blur-xs ${
                                currentStock <= 5 ? 'bg-amber-500/95' : 'bg-black/70'
                              }`}
                            >
                              {isOut
                                ? isRtl
                                  ? 'نفذ'
                                  : 'Out'
                                : isRtl
                                  ? `متبقي ${currentStock}`
                                  : `${currentStock} left`}
                            </span>
                            {p.offer > 0 && (
                              <span
                                dir='ltr'
                                className='absolute bottom-1.5 end-1.5 px-1.5 py-0.5 rounded-full bg-[#00d632] text-[#061006] text-[9px] font-mono font-black shadow-xs'
                              >
                                -{p.offer}%
                              </span>
                            )}
                          </div>
                          <p className='text-[11.5px] font-extrabold text-neutral-100 truncate'>
                            {isRtl ? p.nameAr : p.nameEn}
                          </p>
                          <div
                            className='mt-1.5 pt-1.5 border-t border-neutral-800/90 flex items-center justify-between gap-1'
                            dir='ltr'
                          >
                            <span className='text-[9px] font-mono text-neutral-500 truncate'>
                              {p.barcode}
                            </span>
                            <div className='flex items-baseline gap-1 shrink-0'>
                              {p.offer > 0 && (
                                <span className='text-[9px] font-mono line-through text-neutral-500'>
                                  {p.price.toFixed(0)}
                                </span>
                              )}
                              <span
                                className={`text-[11px] font-mono font-black ${
                                  p.offer > 0 ? 'text-[#3EEA85]' : 'text-white'
                                }`}
                              >
                                E£ {discounted.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Right Live Interactive Dark POS Cart Panel (5 cols) */}
                <div className='lg:col-span-5 rounded-[20px] bg-[#1E1F20] border border-neutral-800 p-4 flex flex-col justify-between'>
                  <div className='flex flex-col flex-1 min-h-0'>
                    <div className='flex items-center justify-between pb-2.5 border-b border-neutral-800'>
                      <span className='px-2.5 py-0.5 rounded-full bg-neutral-800 text-neutral-200 text-[10.5px] font-black'>
                        {isRtl ? `${totalItemCount} عناصر` : `${totalItemCount} items`}
                      </span>
                      <div className='flex items-center gap-1.5 text-[10px] font-bold text-neutral-400'>
                        <button
                          type='button'
                          onClick={handleToggleHold}
                          className='px-2.5 py-1 rounded-lg bg-[#282A2C] hover:bg-[#323538] text-neutral-200 flex items-center gap-1 cursor-pointer transition-colors'
                        >
                          <PauseCircle className='size-3' />
                          <span>
                            {cartLines.length === 0 && heldCart
                              ? isRtl
                                ? 'استرجاع'
                                : 'Resume'
                              : isRtl
                                ? 'تعليق'
                                : 'Hold'}
                          </span>
                        </button>
                        <button
                          type='button'
                          onClick={handleClearCart}
                          disabled={cartLines.length === 0}
                          className='px-1.5 py-1 flex items-center gap-1 hover:text-rose-400 cursor-pointer disabled:opacity-35 transition-colors'
                        >
                          <RotateCcw className='size-3' />
                          <span>{isRtl ? 'مسح' : 'Clear'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Cart Items List */}
                    <div className='flex-1 overflow-y-auto my-2 space-y-1 max-h-[290px] pe-0.5'>
                      {cartLines.length === 0 ? (
                        <div className='h-full min-h-[190px] flex flex-col items-center justify-center text-center px-4 py-8 rounded-xl bg-[#242628] border border-dashed border-neutral-700/80 text-neutral-400 space-y-2'>
                          <MousePointerClick className='size-6 text-[#00d632]' />
                          <p className='text-xs font-bold text-neutral-200'>
                            {isRtl ? 'السلة فارغة — اضغط على أي منتج للبدء!' : 'Cart is empty — click any product!'}
                          </p>
                        </div>
                      ) : (
                        cartLines.map((line) => (
                          <div
                            key={line.prod.id}
                            className='py-2 border-b border-neutral-800/80 flex items-center justify-between gap-2'
                          >
                            <div className='min-w-0'>
                              <p className='text-xs font-extrabold text-neutral-100 truncate'>
                                {isRtl ? line.prod.nameAr : line.prod.nameEn}
                              </p>
                              <div
                                className='flex items-center gap-1.5 text-[10px] font-mono mt-0.5'
                                dir='ltr'
                              >
                                {line.prod.offer > 0 && (
                                  <span className='line-through text-neutral-500'>
                                    E£ {line.originalUnit.toFixed(2)}
                                  </span>
                                )}
                                <span
                                  className={
                                    line.prod.offer > 0
                                      ? 'font-bold text-[#3EEA85]'
                                      : 'text-neutral-400'
                                  }
                                >
                                  E£ {line.discountedUnit.toFixed(2)}
                                </span>
                              </div>
                              {line.prod.offer > 0 && (
                                <span className='mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#00d632]/15 text-[#3EEA85] text-[9.5px] font-bold'>
                                  <BadgePercent className='size-2.5' />
                                  {isRtl ? line.prod.offerTitleAr : line.prod.offerTitleEn} (-
                                  {line.prod.offer}%)
                                </span>
                              )}
                            </div>

                            <div className='flex items-center gap-2 shrink-0'>
                              <div className='flex items-center gap-1 bg-[#282A2C] p-0.5 rounded-lg'>
                                <button
                                  type='button'
                                  onClick={() => handleStepQty(line.prod.id, -1)}
                                  className='size-6 rounded bg-[#323538] hover:bg-neutral-600 text-neutral-100 flex items-center justify-center cursor-pointer active:scale-90 transition-all'
                                >
                                  <Minus className='size-2.5' />
                                </button>
                                <span className='text-[11px] font-mono font-black text-white min-w-[16px] text-center'>
                                  {line.qty}
                                </span>
                                <button
                                  type='button'
                                  onClick={() => handleStepQty(line.prod.id, 1)}
                                  className='size-6 rounded bg-white hover:bg-neutral-200 text-black flex items-center justify-center cursor-pointer active:scale-90 transition-all'
                                >
                                  <Plus className='size-2.5' />
                                </button>
                              </div>
                              <div className='text-end font-mono min-w-[58px]' dir='ltr'>
                                {line.lineSaved > 0 && (
                                  <span className='block text-[9px] line-through text-neutral-500'>
                                    {line.lineOriginal.toFixed(2)}
                                  </span>
                                )}
                                <span className='block text-xs font-black text-white'>
                                  {line.lineNet.toFixed(2)}
                                </span>
                                {line.lineSaved > 0 && (
                                  <span className='block text-[9px] font-bold text-[#3EEA85]'>
                                    -{line.lineSaved.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Dark Cart Summary & Live Checkout CTA */}
                  <div className='pt-3 border-t border-neutral-800 space-y-1.5'>
                    <div className='flex justify-between text-[11px] text-neutral-400'>
                      <span>
                        {discountTotal > 0
                          ? isRtl
                            ? 'المجموع قبل الخصم:'
                            : 'Subtotal (before discount):'
                          : isRtl
                            ? 'المجموع الفرعي:'
                            : 'Subtotal:'}
                      </span>
                      <span className='font-mono font-bold text-neutral-200' dir='ltr'>
                        E£ {grossSubtotal.toFixed(2)}
                      </span>
                    </div>
                    {discountTotal > 0 && (
                      <div className='flex justify-between text-[11px] text-[#3EEA85] font-bold'>
                        <span>{isRtl ? 'خصومات العروض:' : 'Offers Discount:'}</span>
                        <span className='font-mono' dir='ltr'>
                          - E£ {discountTotal.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className='flex justify-between items-center pt-2 border-t border-neutral-800 text-sm font-black text-white'>
                      <span>{isRtl ? 'الإجمالي النهائي:' : 'Grand Total:'}</span>
                      <span className='font-mono text-lg text-white' dir='ltr'>
                        E£ {grandTotal.toFixed(2)}
                      </span>
                    </div>
                    <button
                      type='button'
                      disabled={cartLines.length === 0}
                      onClick={handleOpenCheckout}
                      className='w-full mt-2 py-3 rounded-[12px] bg-[#00d632] hover:brightness-95 text-[#061006] font-black text-xs cursor-pointer transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed'
                    >
                      {isRtl
                        ? `إتمام الطلب (${grandTotal.toFixed(2)} ج.م) ←`
                        : `Complete Order (${grandTotal.toFixed(2)} LE) →`}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* SCREEN 2: LIVE INTERACTIVE CHECKOUT + REAL CASH REGISTER SFX*/}
            {/* ═══════════════════════════════════════════════════════════ */}
            {screen === 'checkout' && (
              <div
                key='tab-checkout'
                className='flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 sm:p-5 bg-[#131314] animate-in fade-in duration-200'
              >
                {/* Left Signature Bold Green Panel */}
                <div className='rounded-[24px] border-2 border-[#3EEA85] bg-gradient-to-br from-[#00d632] via-[#00c42e] to-[#00ad28] text-black p-6 sm:p-8 flex flex-col justify-between min-h-[460px] shadow-[0_12px_40px_rgba(0,214,50,0.22)]'>
                  <div className='flex items-center justify-between text-xs'>
                    <div>
                      <p className='font-black'>BIM</p>
                      <p className='text-[11px] font-bold text-black/70'>
                        {isRtl ? 'فرع المعادي' : 'Maadi Branch'}
                      </p>
                    </div>
                    <span className='px-3 py-1 rounded-full bg-black/10 border border-black/15 text-[10px] font-extrabold uppercase'>
                      {showSuccessAnim ? (isRtl ? 'تم الدفع ✓' : 'Paid ✓') : paymentMethod}
                    </span>
                  </div>

                  <div className='my-auto flex flex-col items-center justify-center text-center py-6'>
                    {showSuccessAnim ? (
                      <div className='flex flex-col items-center space-y-3'>
                        <svg viewBox='0 0 80 80' fill='none' className='size-24 text-black'>
                          <path
                            d='M16 42.5L32.5 58.5L65 23'
                            pathLength={1}
                            stroke='currentColor'
                            strokeWidth='3.5'
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            className='tablet-check-path'
                          />
                        </svg>
                        <h3 dir='ltr' className='text-4xl sm:text-5xl font-light tracking-[0.04em] text-black'>
                          Success
                        </h3>
                        <p className='text-xs font-light text-black/75'>
                          {isRtl ? 'جاري إصدار الفاتورة الرقمية بدون ورق...' : 'Opening your paperless receipt...'}
                        </p>
                      </div>
                    ) : (
                      <div className='space-y-3'>
                        <span className='text-[11px] font-extrabold uppercase tracking-[0.2em] text-black/70'>
                          {isRtl ? 'المبلغ المطلوب دفعه' : 'Total Amount Due'}
                        </span>
                        <div dir='ltr' className='font-mono text-5xl sm:text-6xl font-black tracking-tight'>
                          {grandTotal.toFixed(2)} <span className='text-2xl text-black/80'>LE.</span>
                        </div>
                        {discountTotal > 0 && (
                          <span
                            dir='ltr'
                            className='inline-block px-3 py-1 rounded-full bg-black/10 text-[11px] font-mono font-bold'
                          >
                            {isRtl ? 'خصم العروض' : 'Offers'} -{discountTotal.toFixed(2)} LE
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className='pt-3 border-t border-black/15 flex items-center justify-between text-xs font-bold'>
                    <span>
                      {isRtl ? `عدد الأصناف: ${totalItemCount}` : `Items: ${totalItemCount}`}
                    </span>
                    {paymentMethod === 'CASH' && changeDue > 0 ? (
                      <span dir='ltr' className='px-2.5 py-0.5 rounded-full bg-black/15 font-mono'>
                        {isRtl ? 'الباقي:' : 'Change:'} {changeDue.toFixed(2)} LE
                      </span>
                    ) : (
                      <span>{isRtl ? 'بدون فاتورة ورق 🌿' : 'Paperless 🌿'}</span>
                    )}
                  </div>
                </div>

                {/* Right Live Interactive Dark Checkout Controls */}
                <div className='rounded-[24px] bg-[#1E1F20] border border-neutral-800 p-5 flex flex-col justify-between gap-4'>
                  <div className='space-y-3.5'>
                    <div className='flex items-center justify-between'>
                      <p className='text-xs font-extrabold text-white'>
                        {isRtl ? 'اختر طريقة الدفع' : 'Select Payment Method'}
                      </p>
                      <button
                        type='button'
                        onClick={() => setScreen('catalog')}
                        className='inline-flex items-center gap-1 text-[11px] font-bold text-neutral-400 hover:text-white cursor-pointer'
                      >
                        <ArrowLeft className={`size-3 ${isRtl ? 'rotate-180' : ''}`} />
                        <span>{isRtl ? 'تعديل السلة' : 'Edit Cart'}</span>
                      </button>
                    </div>

                    <div className='grid grid-cols-4 gap-2'>
                      {(
                        [
                          { id: 'CASH', label: isRtl ? 'كاش' : 'Cash', icon: Banknote },
                          { id: 'CARD', label: isRtl ? 'كارد' : 'Card', icon: CreditCard },
                          { id: 'INSTAPAY', label: isRtl ? 'إنستاباي' : 'InstaPay', icon: Zap },
                          { id: 'SPLIT', label: isRtl ? 'مقسّم' : 'Split', icon: Sparkles },
                        ] as const
                      ).map((m) => {
                        const MIcon = m.icon
                        const active = paymentMethod === m.id
                        return (
                          <button
                            key={m.id}
                            type='button'
                            onClick={() => {
                              playDemoBeep(soundEnabled, 'tap')
                              setPaymentMethod(m.id)
                            }}
                            className={`p-2.5 rounded-xl border text-center space-y-1 cursor-pointer transition-all ${
                              active
                                ? 'bg-white text-black border-white shadow-sm'
                                : 'bg-[#282A2C] text-neutral-300 border-neutral-700/80 hover:border-neutral-500'
                            }`}
                          >
                            <MIcon
                              className={`size-4 mx-auto ${active ? 'text-[#059624]' : 'text-neutral-400'}`}
                            />
                            <span className='block text-[10px] font-bold'>{m.label}</span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Dynamic Payment Method Input */}
                    {paymentMethod === 'CASH' ? (
                      <div className='rounded-xl bg-[#242628] border border-neutral-800 p-3 space-y-2'>
                        <div className='flex items-center justify-between text-[10.5px]'>
                          <span className='font-bold text-neutral-400'>
                            {isRtl ? 'المبلغ المستلم من العميل' : 'Cash Tendered'}
                          </span>
                          <span className='font-mono text-[#3EEA85] font-bold' dir='ltr'>
                            {isRtl ? 'الباقي:' : 'Change:'} {changeDue.toFixed(2)} LE
                          </span>
                        </div>
                        <input
                          type='number'
                          dir='ltr'
                          value={cashTendered}
                          onChange={(e) => setCashTendered(e.target.value)}
                          className='w-full h-9 px-3 rounded-lg bg-[#131314] border border-neutral-700 font-mono text-sm font-black text-white outline-none focus:border-[#00d632]'
                        />
                        <div className='flex items-center gap-1.5'>
                          {[grandTotal, Math.ceil(grandTotal / 100) * 100, 500, 1000]
                            .filter((v, i, arr) => v >= grandTotal && arr.indexOf(v) === i)
                            .slice(0, 4)
                            .map((amt) => (
                              <button
                                key={amt}
                                type='button'
                                onClick={() => setCashTendered(amt.toFixed(2))}
                                className='flex-1 py-1 rounded-lg bg-[#282A2C] hover:bg-neutral-700 text-[10px] font-mono font-bold text-white cursor-pointer'
                              >
                                {amt.toFixed(0)}
                              </button>
                            ))}
                        </div>
                      </div>
                    ) : paymentMethod === 'SPLIT' ? (
                      <div className='rounded-xl bg-[#242628] border border-neutral-800 p-3 space-y-1.5 text-xs'>
                        <span className='text-[10px] font-bold text-neutral-400'>
                          {isRtl ? 'تقسيم الدفع التلقائي' : 'Auto Split Payment'}
                        </span>
                        <div className='flex justify-between font-mono text-white font-bold'>
                          <span>{isRtl ? 'كاش (Cash)' : 'Cash'}</span>
                          <span dir='ltr'>{(grandTotal / 2).toFixed(2)} LE</span>
                        </div>
                        <div className='flex justify-between font-mono text-[#3EEA85] font-bold'>
                          <span>{isRtl ? 'إنستاباي (InstaPay)' : 'InstaPay'}</span>
                          <span dir='ltr'>{(grandTotal - grandTotal / 2).toFixed(2)} LE</span>
                        </div>
                      </div>
                    ) : (
                      <div className='rounded-xl bg-[#242628] border border-neutral-800 p-3 space-y-1.5'>
                        <span className='text-[10px] font-bold text-neutral-400'>
                          {paymentMethod === 'INSTAPAY'
                            ? isRtl
                              ? 'الرقم المرجعي للتحويل (InstaPay Ref)'
                              : 'InstaPay Reference Number'
                            : isRtl
                              ? 'رقم عملية الكارد (Card Auth Ref)'
                              : 'Card Authorization Reference'}
                        </span>
                        <input
                          type='text'
                          dir='ltr'
                          value={refNumber}
                          onChange={(e) => setRefNumber(e.target.value)}
                          className='w-full h-9 px-3 rounded-lg bg-[#131314] border border-neutral-700 font-mono text-xs font-black text-white outline-none focus:border-[#00d632]'
                        />
                      </div>
                    )}

                    {/* Customer Phone + Auto WhatsApp PDF Toggle */}
                    <div className='rounded-xl bg-[#0D2315] border border-[#00d632]/30 p-3 space-y-2'>
                      <div className='flex items-center justify-between gap-2'>
                        <div className='flex items-center gap-2 min-w-0'>
                          <MessageCircle className='size-4 text-[#25D366] shrink-0' />
                          <span className='text-xs font-extrabold text-white truncate'>
                            {isRtl ? 'إرسال الفاتورة PDF واتساب تلقائياً' : 'Auto-send WhatsApp PDF'}
                          </span>
                        </div>
                        <button
                          type='button'
                          onClick={() => {
                            playDemoBeep(soundEnabled, 'tap')
                            setAutoWhatsApp((v) => !v)
                          }}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black cursor-pointer transition-colors ${
                            autoWhatsApp
                              ? 'bg-[#00d632] text-[#061006]'
                              : 'bg-neutral-800 text-neutral-400'
                          }`}
                        >
                          {autoWhatsApp ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <input
                        type='tel'
                        dir='ltr'
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder='01001234821'
                        className='w-full h-8 px-2.5 rounded-lg bg-black/35 border border-[#00d632]/25 font-mono text-xs text-white outline-none focus:border-[#00d632]'
                      />
                    </div>
                  </div>

                  {/* Confirm Payment Button (Triggers REAL Cash Sound + Success + Live Receipt!) */}
                  <button
                    type='button'
                    disabled={cartLines.length === 0 || showSuccessAnim}
                    onClick={handleConfirmPayment}
                    className='w-full py-3.5 rounded-xl bg-[#00d632] hover:brightness-95 text-[#061006] text-xs sm:text-sm font-black cursor-pointer transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(0,214,50,0.28)]'
                  >
                    <Volume2 className='size-4' />
                    <span>
                      {showSuccessAnim
                        ? isRtl
                          ? 'تم الدفع بنجاح! جاري عرض الريسيت...'
                          : 'Paid! Opening receipt...'
                        : isRtl
                          ? `تأكيد الدفع (${grandTotal.toFixed(2)} ج.م) — اسمع الصوت!`
                          : `Confirm & Pay (${grandTotal.toFixed(2)} LE) — Hear SFX!`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* SCREEN 3: LIVE GENERATED PAPERLESS RECEIPT (NFC / PDF / WA) */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {screen === 'receipt' && (
              <div
                key='tab-receipt'
                className='flex-1 grid grid-cols-1 lg:grid-cols-2 gap-5 p-4 sm:p-6 bg-[#131314] animate-in fade-in duration-200 items-center'
              >
                {/* Left: Real Dynamic Digital Receipt Card */}
                <div className='mx-auto w-full max-w-[340px] rounded-[24px] border border-white/15 bg-white text-[#101410] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] space-y-3'>
                  <div className='flex items-center justify-between border-b border-neutral-100 pb-2.5'>
                    <div>
                      <p className='text-xs font-black'>BIM — {isRtl ? 'فرع المعادي' : 'Maadi'}</p>
                      <p dir='ltr' className='text-[10px] font-mono text-neutral-500'>
                        #{displayReceipt.invoiceNumber} · {displayReceipt.issuedAt}
                      </p>
                    </div>
                    <span className='px-2 py-0.5 rounded-full bg-[#e8f9ec] text-[#15803d] text-[10px] font-black'>
                      {giftMode
                        ? isRtl
                          ? '🎁 هدية'
                          : '🎁 Gift'
                        : isRtl
                          ? 'بدون ورق'
                          : 'Paperless'}
                    </span>
                  </div>

                  {/* Real Items From Visitor's Order */}
                  <div className='space-y-2 text-[11px] max-h-[160px] overflow-y-auto'>
                    {displayReceipt.items.map((it) => (
                      <div key={it.id} className='flex justify-between items-start gap-2'>
                        <div className='min-w-0'>
                          <span className='font-bold text-[#101410] block truncate'>
                            {isRtl ? it.nameAr : it.nameEn} ×{it.qty}
                          </span>
                          {!giftMode && it.offer > 0 && (
                            <span className='text-[9.5px] font-bold text-[#059624]'>
                              {isRtl ? it.offerTitleAr : it.offerTitleEn} (-{it.offer}%)
                            </span>
                          )}
                        </div>
                        {!giftMode && (
                          <div className='text-end font-mono shrink-0' dir='ltr'>
                            {it.lineSaved > 0 && (
                              <span className='block text-[9px] line-through text-neutral-400'>
                                {it.lineOriginal.toFixed(2)}
                              </span>
                            )}
                            <span className='font-bold'>{it.lineNet.toFixed(2)} LE</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Totals or Gift Notice */}
                  {giftMode ? (
                    <div className='pt-2.5 border-t border-dashed border-neutral-300 text-center space-y-1'>
                      <p className='text-[11px] font-black text-neutral-800'>
                        {isRtl ? '🎁 إيصال هدية — الأسعار مخفية' : '🎁 Gift Receipt — Prices Hidden'}
                      </p>
                      <p className='text-[9.5px] text-neutral-500'>
                        {isRtl
                          ? 'صالح للاستبدال خلال 14 يوم برقم الإيصال'
                          : 'Valid for exchange within 14 days'}
                      </p>
                    </div>
                  ) : (
                    <div className='pt-2.5 border-t border-dashed border-neutral-300 space-y-1'>
                      {displayReceipt.discountTotal > 0 && (
                        <div className='flex justify-between text-[10.5px] text-[#059624] font-bold'>
                          <span>{isRtl ? 'إجمالي التوفير:' : 'Total Savings:'}</span>
                          <span dir='ltr' className='font-mono'>
                            -{displayReceipt.discountTotal.toFixed(2)} LE
                          </span>
                        </div>
                      )}
                      <div className='flex items-center justify-between pt-1'>
                        <div>
                          <span className='block text-[10px] text-neutral-500'>
                            {isRtl ? 'الإجمالي النهائي' : 'Grand Total'} ({displayReceipt.paymentMethod})
                          </span>
                          <span dir='ltr' className='font-mono text-lg font-black'>
                            {displayReceipt.grandTotal.toFixed(2)} LE
                          </span>
                        </div>
                        <div className='size-12 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center'>
                          <QrCode className='size-7 text-[#101410]' />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Real 1-Click PDF Download */}
                  <button
                    type='button'
                    disabled={isDownloadingPdf}
                    onClick={handleDownloadDemoPdf}
                    className='w-full py-2.5 rounded-full bg-[#00d632] hover:brightness-95 text-[#061006] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all'
                  >
                    {isDownloadingPdf ? (
                      <Loader2 className='size-3.5 animate-spin' />
                    ) : (
                      <Download className='size-3.5' />
                    )}
                    <span>
                      {isDownloadingPdf
                        ? isRtl
                          ? 'جاري تجهيز PDF...'
                          : 'Generating PDF...'
                        : isRtl
                          ? 'تحميل الفاتورة PDF حقيقية'
                          : 'Download Real PDF Receipt'}
                    </span>
                  </button>
                </div>

                {/* Right: Interactive Paperless Delivery Actions */}
                <div className='space-y-3'>
                  {/* Interactive NFC Tap Action */}
                  <button
                    type='button'
                    onClick={() => {
                      playDemoBeep(soundEnabled, 'scan')
                      setNfcTapped(true)
                      showNotice(
                        isRtl
                          ? 'تم نقل الفاتورة لموبايل العميل بلمسة NFC ✓'
                          : 'Receipt transferred to phone via NFC tap ✓'
                      )
                    }}
                    className='w-full p-4 rounded-2xl bg-[#1E1F20] hover:bg-[#242628] border border-neutral-800 text-white text-start flex items-center justify-between gap-3 cursor-pointer transition-all'
                  >
                    <div className='flex items-center gap-3'>
                      <div className='relative size-11 rounded-xl bg-[#00d632] text-[#061006] flex items-center justify-center shrink-0'>
                        {nfcTapped && (
                          <span
                            className='absolute inset-0 rounded-xl border-2 border-[#00d632]'
                            style={{ animation: 'demoNfcRing 1.2s ease-out infinite' }}
                          />
                        )}
                        <Wifi className='size-5 rotate-90 relative z-10' />
                      </div>
                      <div>
                        <p className='text-xs font-extrabold'>
                          {nfcTapped
                            ? isRtl
                              ? 'تم استلام الفاتورة عبر NFC ✓'
                              : 'NFC Tap Delivered ✓'
                            : isRtl
                              ? 'اضغط لتجربة لمسة NFC للعميل'
                              : 'Tap to Test NFC Receipt Transfer'}
                        </p>
                        <p className='text-[11px] text-neutral-400'>
                          {isRtl
                            ? 'تفتح مباشرة على موبايل العميل بدون ورق أو تطبيق'
                            : 'Opens instantly on customer phone · Zero paper'}
                        </p>
                      </div>
                    </div>
                    {nfcTapped && <Check className='size-4 text-[#3EEA85] stroke-[3] shrink-0' />}
                  </button>

                  {/* Interactive WhatsApp PDF Action */}
                  <button
                    type='button'
                    onClick={() => {
                      playDemoBeep(soundEnabled, 'scan')
                      setWaSent(true)
                      showNotice(
                        isRtl
                          ? `تم إرسال ${displayReceipt.invoiceNumber}.pdf على واتساب ✓✓`
                          : `Sent ${displayReceipt.invoiceNumber}.pdf on WhatsApp ✓✓`
                      )
                    }}
                    className='w-full p-4 rounded-2xl bg-[#0D2315] hover:bg-[#102c1b] border border-[#00d632]/30 text-start flex items-center justify-between gap-3 cursor-pointer transition-all'
                  >
                    <div className='flex items-center gap-3'>
                      <div className='size-10 rounded-xl bg-[#25D366]/20 text-[#25D366] flex items-center justify-center shrink-0'>
                        <MessageCircle className='size-5' />
                      </div>
                      <div>
                        <p className='text-xs font-extrabold text-white'>
                          {waSent
                            ? isRtl
                              ? 'تم إرسال PDF على واتساب ✓✓'
                              : 'PDF Sent on WhatsApp ✓✓'
                            : isRtl
                              ? 'اضغط لإرسال الفاتورة PDF واتساب'
                              : 'Click to Send PDF on WhatsApp'}
                        </p>
                        <p className='text-[10.5px] text-neutral-400 font-mono' dir='ltr'>
                          {displayReceipt.customerPhone || '01001234821'}
                        </p>
                      </div>
                    </div>
                    {waSent && <CheckCheck className='size-4 text-[#38BDF8] shrink-0' />}
                  </button>

                  {/* Interactive Gift Receipt Toggle */}
                  <button
                    type='button'
                    onClick={() => {
                      playDemoBeep(soundEnabled, 'tap')
                      setGiftMode((v) => !v)
                    }}
                    className={`w-full p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                      giftMode
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                        : 'bg-[#1E1F20] hover:bg-[#242628] border-neutral-800 text-neutral-200'
                    }`}
                  >
                    <span className='inline-flex items-center gap-2 text-xs font-bold'>
                      <Gift className='size-4 text-amber-400' />
                      <span>
                        {isRtl ? 'وضع إيصال الهدية (إخفاء الأسعار)' : 'Gift Receipt Mode (Hide Prices)'}
                      </span>
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                        giftMode ? 'bg-amber-400 text-black' : 'bg-[#282A2C] text-neutral-400'
                      }`}
                    >
                      {giftMode ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  {/* Start New Order Button */}
                  <button
                    type='button'
                    onClick={() => {
                      playDemoBeep(soundEnabled, 'tap')
                      setScreen('catalog')
                    }}
                    className='w-full py-3 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs font-black cursor-pointer transition-all'
                  >
                    {isRtl ? '+ بدء طلب جديد' : '+ Start New Order'}
                  </button>
                </div>
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* SCREEN 4: LIVE INTERACTIVE CASHIER PIN LOCK SCREEN          */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {screen === 'pin' && (
              <div
                key='tab-pin'
                className='flex-1 bg-[#131314] text-white p-6 flex flex-col lg:flex-row items-center justify-center gap-10 animate-in fade-in duration-200'
              >
                <div className='space-y-4 text-center lg:text-start max-w-xs'>
                  <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00d632]/15 border border-[#00d632]/25 text-[#3EEA85] text-[10.5px] font-bold'>
                    <Lock className='size-3' />
                    <span>{isRtl ? 'ابدأ التجربة من دخول الكاشير' : 'Start with Cashier PIN'}</span>
                  </span>
                  <h3 className='text-2xl font-black text-white'>
                    {isRtl ? 'اختر الكاشير واكتب الباس من 1 لـ 4' : 'Pick a cashier & enter PIN 1234'}
                  </h3>
                  <div className='inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#1E1F20] border border-[#00d632]/30 text-xs font-bold text-neutral-200'>
                    <span>{isRtl ? 'الباس التجريبي:' : 'Demo PIN:'}</span>
                    <span dir='ltr' className='font-mono font-black text-[#00d632] tracking-[0.2em]'>
                      1234
                    </span>
                  </div>
                  <div className='flex items-center justify-center lg:justify-start gap-3.5 pt-1'>
                    {DEMO_CASHIERS.map((c) => {
                      const active = c.id === selectedPinCashierId
                      return (
                        <button
                          key={c.id}
                          type='button'
                          onClick={() => {
                            playDemoBeep(soundEnabled, 'tap')
                            setSelectedPinCashierId(c.id)
                            setPinDigits('')
                          }}
                          className='flex flex-col items-center gap-1.5 cursor-pointer group'
                        >
                          <div
                            className={`size-13 rounded-full flex items-center justify-center font-black text-sm transition-all ${
                              active
                                ? 'bg-[#00d632] text-[#061006] ring-2 ring-[#00d632] ring-offset-2 ring-offset-[#131314] scale-105'
                                : 'bg-[#1E1F20] border border-neutral-800 text-neutral-400 group-hover:text-white'
                            }`}
                          >
                            {c.init}
                          </div>
                          <span className='text-[11px] font-bold text-neutral-300'>
                            {isRtl ? c.nameAr : c.nameEn}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Live Interactive PIN Keypad */}
                <div className='w-full max-w-[260px] rounded-3xl bg-[#1E1F20] border border-neutral-800 p-5 space-y-4 shadow-xl'>
                  <div className='flex items-center justify-center gap-3 py-1'>
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className={`size-3.5 rounded-full transition-all ${
                          pinError
                            ? 'bg-rose-500 scale-110'
                            : idx < pinDigits.length
                              ? 'bg-[#00d632] scale-110 shadow-[0_0_12px_#00d632]'
                              : 'border border-neutral-600'
                        }`}
                      />
                    ))}
                  </div>
                  <div dir='ltr' className='grid grid-cols-3 gap-2'>
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0'].map((k) => (
                      <button
                        key={k}
                        type='button'
                        onClick={() => handlePinKey(k)}
                        className='h-11 rounded-xl bg-[#282A2C] hover:bg-neutral-700 active:scale-95 border border-neutral-700/60 font-mono text-sm font-black flex items-center justify-center text-white cursor-pointer transition-all'
                      >
                        {k}
                      </button>
                    ))}
                    <button
                      type='button'
                      onClick={() => handlePinKey('DEL')}
                      className='h-11 rounded-xl bg-[#282A2C] hover:bg-neutral-700 active:scale-95 border border-neutral-700/60 flex items-center justify-center text-neutral-300 cursor-pointer transition-all'
                    >
                      <Delete className='size-4' />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
