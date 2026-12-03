import * as React from 'react'
import { BrandLoader } from '@/components/brand-loader'
import {
  Banknote,
  CreditCard,
  QrCode,
  CheckCircle2,
  Printer,
  RotateCcw,
  Zap,
  ExternalLink,
  Copy,
  Check,
  MessageCircle,
  Send,
  Hash,
  Gift,
  Split,
  Plus,
  Trash2,
  User as UserIcon,
  Phone,
  Receipt,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { CustomizedInvoiceView } from '@/features/invoices/components/customized-invoice-view'
import { useDirection } from '@/context/direction-provider'
import { api } from '@/lib/api-client'
import { lookupOfflineClientByPhone } from '@/lib/pos-offline-db'
import { generateInvoicePdfBase64 } from '@/lib/invoice-pdf'
import type { Merchant, Branch, User, Invoice, InvoiceTemplate } from '@/types/saas'
import type { POSCartItem, PaymentMethod, SinglePaymentMethod, SplitPaymentEntry } from '../types'
import type { PosTotalsResult } from '../lib/pos-pricing'
import { toast } from 'sonner'

interface PosCheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  merchant: Merchant
  branch: Branch | null
  cashier: User
  cartItems: POSCartItem[]
  pricing: PosTotalsResult
  template?: InvoiceTemplate | null
  onCompleteSale: (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    referenceNumber?: string,
    customer?: { name?: string; phone?: string }
  ) => Promise<Invoice | null>
  onNewOrder: () => void
}

// Cached preloaded audio for zero-latency playback of the real cash sound effect
let cachedPaymentAudio: HTMLAudioElement | null = null
function getPaymentAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!cachedPaymentAudio) {
    cachedPaymentAudio = new Audio('/sounds/payment-success.m4a')
    cachedPaymentAudio.preload = 'auto'
    cachedPaymentAudio.volume = 1.0
  }
  return cachedPaymentAudio
}

// Fallback synthesized cash register sound (only if audio file cannot play)
function playFallbackCashSynth() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    const now = ctx.currentTime
    const bellStart = now + 0.08
    for (const p of [
      { freq: 1567.98, vol: 0.16, dur: 0.72 },
      { freq: 2093.0, vol: 0.24, dur: 0.95 },
      { freq: 4186.01, vol: 0.12, dur: 0.5 },
    ]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(p.freq, bellStart)
      gain.gain.setValueAtTime(0.001, bellStart)
      gain.gain.exponentialRampToValueAtTime(p.vol, bellStart + 0.005)
      gain.gain.exponentialRampToValueAtTime(0.0006, bellStart + p.dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(bellStart)
      osc.stop(bellStart + p.dur + 0.03)
    }
  } catch {
    // Ignore browser audio restrictions
  }
}

// Play the real Money / Cash sound effect saved in /public/sounds/payment-success.m4a
function playCashRegisterSound() {
  try {
    const audio = getPaymentAudio()
    if (audio) {
      audio.currentTime = 0
      const promise = audio.play()
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => playFallbackCashSynth())
      }
      return
    }
  } catch {
    // Fallback below
  }
  playFallbackCashSynth()
}

export function PosCheckoutModal({
  isOpen,
  onClose,
  merchant,
  branch,
  cashier,
  cartItems,
  pricing,
  template,
  onCompleteSale,
  onNewOrder,
}: PosCheckoutModalProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const [paymentMethod, setPaymentMethod] = React.useState<SinglePaymentMethod>('CASH')
  const [isSplitMode, setIsSplitMode] = React.useState<boolean>(false)
  const [splitEntries, setSplitEntries] = React.useState<SplitPaymentEntry[]>([])
  const [tenderedAmount, setTenderedAmount] = React.useState<string>('')
  const [referenceNumber, setReferenceNumber] = React.useState<string>('')
  const [isGiftReceipt, setIsGiftReceipt] = React.useState<boolean>(false)
  const [autoSendWhatsApp, setAutoSendWhatsApp] = React.useState<boolean>(false)
  const [isProcessing, setIsProcessing] = React.useState<boolean>(false)
  const [completedInvoice, setCompletedInvoice] = React.useState<Invoice | null>(null)
  const [stage, setStage] = React.useState<'checkout' | 'success' | 'receipt'>('checkout')
  const [copiedLink, setCopiedLink] = React.useState<boolean>(false)
  const [customerPhone, setCustomerPhone] = React.useState<string>('')
  const [customerName, setCustomerName] = React.useState<string>('')
  const [isLookingUpClient, setIsLookingUpClient] = React.useState<boolean>(false)
  const [clientLookupSource, setClientLookupSource] = React.useState<string | null>(null)
  const [waStatus, setWaStatus] = React.useState<'disconnected' | 'connecting' | 'qr' | 'connected'>('disconnected')
  const [isSendingWa, setIsSendingWa] = React.useState(false)
  const [waSentTo, setWaSentTo] = React.useState<string | null>(null)
  const flipTimerRef = React.useRef<number | null>(null)

  // Clear pending flip timer on unmount
  React.useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current)
    }
  }, [])

  // Fetch WhatsApp status & preload payment sound when modal opens
  React.useEffect(() => {
    if (!isOpen) return
    getPaymentAudio()?.load()
    let cancelled = false
    api.whatsapp
      .getStatus(merchant.id)
      .then((snap) => {
        if (!cancelled) setWaStatus(snap.status)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isOpen, merchant.id])

  // Dashboard-driven totals (Per-item Offers BEFORE tax, Dashboard Fees/Taxes AT THE END)
  const grandTotal = pricing.grandTotal

  const buildDefaultSplits = React.useCallback((total: number): SplitPaymentEntry[] => {
    const firstHalf = Math.round((total / 2) * 100) / 100
    const secondHalf = Math.max(0, Math.round((total - firstHalf) * 100) / 100)
    return [
      { id: 'split-1', method: 'CASH', amount: firstHalf.toFixed(2), referenceNumber: '' },
      { id: 'split-2', method: 'CARD', amount: secondHalf.toFixed(2), referenceNumber: '' },
    ]
  }, [])

  // Reset state whenever modal opens fresh
  React.useEffect(() => {
    if (isOpen) {
      if (flipTimerRef.current) {
        window.clearTimeout(flipTimerRef.current)
        flipTimerRef.current = null
      }
      setTenderedAmount(grandTotal.toFixed(2))
      setReferenceNumber('')
      setIsSplitMode(false)
      setSplitEntries(buildDefaultSplits(grandTotal))
      setIsGiftReceipt(false)
      setAutoSendWhatsApp(false)
      setCompletedInvoice(null)
      setStage('checkout')
      setIsProcessing(false)
      setCustomerPhone('')
      setCustomerName('')
      setClientLookupSource(null)
      setWaSentTo(null)
    }
  }, [isOpen, grandTotal, buildDefaultSplits])

  // Debounced auto-lookup of customer name from phone (DB + WhatsApp/open sources)
  React.useEffect(() => {
    if (!isOpen || completedInvoice) return
    const digits = customerPhone.replace(/\D/g, '')
    if (digits.length < 10) {
      setClientLookupSource(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(async () => {
      setIsLookingUpClient(true)
      try {
        const res = await api.clients.lookup(customerPhone.trim(), merchant.id)
        if (!cancelled && res.name) {
          setCustomerName((prev) => (prev.trim() ? prev : res.name || ''))
          setClientLookupSource(res.source)
        } else if (!cancelled) {
          setClientLookupSource(null)
        }
      } catch {
        // Offline fallback: look up cached clients directly in IndexedDB
        const offlineMatch = await lookupOfflineClientByPhone(merchant.id, customerPhone.trim())
        if (!cancelled && offlineMatch.name) {
          setCustomerName((prev) => (prev.trim() ? prev : offlineMatch.name || ''))
          setClientLookupSource(offlineMatch.source)
        } else if (!cancelled) {
          setClientLookupSource(null)
        }
      } finally {
        if (!cancelled) setIsLookingUpClient(false)
      }
    }, 450)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [customerPhone, isOpen, completedInvoice, merchant.id])

  const numericTendered = parseFloat(tenderedAmount) || 0
  const changeDue = Math.max(0, numericTendered - grandTotal)

  // Split payment totals
  const splitPaidTotal = splitEntries.reduce((sum, entry) => {
    const v = parseFloat(entry.amount)
    return sum + (Number.isFinite(v) && v > 0 ? v : 0)
  }, 0)
  const splitRemaining = Math.max(0, Math.round((grandTotal - splitPaidTotal) * 100) / 100)
  const splitChange = Math.max(0, Math.round((splitPaidTotal - grandTotal) * 100) / 100)
  const areAllSplitRowsValid =
    splitEntries.length >= 2 &&
    splitEntries.every((e) => {
      const v = parseFloat(e.amount)
      return Number.isFinite(v) && v > 0
    })

  const isTenderSufficient = isSplitMode
    ? areAllSplitRowsValid && splitPaidTotal >= grandTotal - 0.01
    : paymentMethod !== 'CASH' || numericTendered >= grandTotal

  const handleQuickAddCash = (amount: number) => {
    const current = parseFloat(tenderedAmount) || 0
    setTenderedAmount((current + amount).toFixed(2))
  }

  const handleAddSplitRow = () => {
    const nextMethods: SinglePaymentMethod[] = ['CASH', 'CARD', 'QR', 'INSTAPAY']
    const used = new Set(splitEntries.map((e) => e.method))
    const picked = nextMethods.find((m) => !used.has(m)) || 'CARD'
    setSplitEntries((prev) => [
      ...prev,
      {
        id: `split-${Date.now()}`,
        method: picked,
        amount: splitRemaining > 0 ? splitRemaining.toFixed(2) : '',
        referenceNumber: '',
      },
    ])
  }

  const handleUpdateSplitRow = (
    id: string,
    patch: Partial<Pick<SplitPaymentEntry, 'method' | 'amount' | 'referenceNumber'>>
  ) => {
    setSplitEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  }

  const handleFillSplitRemaining = (id: string) => {
    const otherPaid = splitEntries.reduce((sum, e) => {
      if (e.id === id) return sum
      const v = parseFloat(e.amount)
      return sum + (Number.isFinite(v) && v > 0 ? v : 0)
    }, 0)
    const needed = Math.max(0, Math.round((grandTotal - otherPaid) * 100) / 100)
    handleUpdateSplitRow(id, { amount: needed.toFixed(2) })
  }

  const handleRemoveSplitRow = (id: string) => {
    if (splitEntries.length <= 2) return
    setSplitEntries((prev) => prev.filter((e) => e.id !== id))
  }

  const formatWhatsAppPhone = (raw: string): string => {
    const ascii = raw
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    let digits = ascii.replace(/\D/g, '')
    if (!digits) return ''
    if (digits.startsWith('00')) digits = digits.slice(2)
    if (digits.length === 11 && digits.startsWith('01')) {
      digits = `2${digits}`
    } else if (digits.length === 10 && digits.startsWith('1')) {
      digits = `20${digits}`
    }
    return digits
  }

  const sendWhatsAppForInvoice = async (targetInvoice: Invoice, rawPhone: string, silentIfInvalid = false) => {
    if (isSendingWa) return

    if (waStatus !== 'connected') {
      if (!silentIfInvalid) {
        toast.error(
          isAr
            ? 'واتساب المتجر غير مربوط — قم بربطه من الداشبورد ← الفواتير ← ربط واتساب'
            : 'Store WhatsApp is not connected — link it from Dashboard → Invoices → WhatsApp'
        )
      }
      return
    }

    const phone = formatWhatsAppPhone(rawPhone)
    if (!phone || phone.length < 10) {
      if (!silentIfInvalid) {
        toast.error(
          isAr
            ? 'من فضلك أدخل رقم واتساب العميل بشكل صحيح (مثال: 010XXXXXXXX)'
            : 'Please enter a valid customer WhatsApp number'
        )
      }
      return
    }

    const totalFormatted = Number(targetInvoice.grandTotal ?? grandTotal).toFixed(2)
    const caption = isGiftReceipt
      ? isAr
        ? `🎁 إيصال هدية من ${merchant.name} 🌿\n🧾 رقم الإيصال: ${targetInvoice.invoiceNumber}\n✨ الأسعار مخفية — صالح للاستبدال وفقاً لسياسة المتجر`
        : `🎁 Gift Receipt from ${merchant.name} 🌿\n🧾 Receipt #: ${targetInvoice.invoiceNumber}\n✨ Prices hidden — valid for exchange per store policy`
      : isAr
        ? `مرحباً بك في ${merchant.name} 🌿\nشكراً لتسوقك معنا!\n🧾 فاتورة رقم: ${targetInvoice.invoiceNumber}\n💰 الإجمالي: E£ ${totalFormatted}`
        : `Thank you for shopping at ${merchant.name} 🌿\n🧾 Invoice #: ${targetInvoice.invoiceNumber}\n💰 Total: E£ ${totalFormatted}`

    setIsSendingWa(true)
    try {
      const pdfBase64 = await generateInvoicePdfBase64({
        invoice: targetInvoice,
        merchant,
        branch,
        template,
        cashierName: cashier.name,
        lang: isAr ? 'ar' : 'en',
        isGiftReceipt,
      })

      const res = await api.whatsapp.sendDocument({
        merchantId: merchant.id,
        phone,
        pdfBase64,
        fileName: `${targetInvoice.invoiceNumber || 'invoice'}${isGiftReceipt ? '-gift' : ''}.pdf`,
        caption,
        invoiceId: targetInvoice.id,
        customerName: customerName.trim() || targetInvoice.customerName || undefined,
      })

      setWaSentTo(res.to)
      toast.success(
        isAr
          ? `تم إرسال الفاتورة PDF مباشرة إلى +${res.to} ✓`
          : `Invoice PDF sent directly to +${res.to} ✓`
      )
    } catch (err: any) {
      toast.error(
        err?.message ||
          (isAr ? 'فشل إرسال ملف الفاتورة عبر واتساب' : 'Failed to send invoice PDF via WhatsApp')
      )
    } finally {
      setIsSendingWa(false)
    }
  }

  const handleSendWhatsApp = async () => {
    if (!completedInvoice) return
    await sendWhatsAppForInvoice(completedInvoice, customerPhone, false)
  }

  const triggerSuccessThenFlip = (inv: Invoice) => {
    setCompletedInvoice(inv)
    setStage('success')
    playCashRegisterSound()

    // Auto-send WhatsApp PDF if enabled during checkout (skip gracefully if offline)
    if (autoSendWhatsApp && customerPhone.trim()) {
      const isOfflineInv = inv.id.startsWith('off-inv-') || (typeof navigator !== 'undefined' && navigator.onLine === false)
      if (isOfflineInv) {
        toast.info(
          isAr
            ? 'الفاتورة محفوظة أوفلاين — إرسال واتساب يتطلب اتصال بالإنترنت'
            : 'Invoice saved offline — WhatsApp sending requires an internet connection'
        )
      } else {
        sendWhatsAppForInvoice(inv, customerPhone, false).catch(() => {})
      }
    }

    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current)
    flipTimerRef.current = window.setTimeout(() => {
      setStage('receipt')
    }, 1450)
  }

  const handleConfirmCheckout = async () => {
    if (!isTenderSufficient || isProcessing) return

    if (autoSendWhatsApp) {
      const formatted = formatWhatsAppPhone(customerPhone)
      if (!formatted || formatted.length < 10) {
        toast.error(
          isAr
            ? 'فعّلت إرسال إيصال الواتساب — أدخل رقم هاتف العميل أولاً'
            : 'WhatsApp receipt is enabled — please enter customer phone number first'
        )
        return
      }
    }

    const customerPayload = {
      name: customerName.trim() || undefined,
      phone: customerPhone.trim() || undefined,
    }

    if (isSplitMode) {
      const splitSummary = splitEntries
        .map((e) => {
          const amt = (parseFloat(e.amount) || 0).toFixed(2)
          const refPart = e.referenceNumber?.trim() ? ` [${e.referenceNumber.trim()}]` : ''
          return `${e.method}: E£ ${amt}${refPart}`
        })
        .join(' + ')

      setIsProcessing(true)
      try {
        const inv = await onCompleteSale('SPLIT', splitPaidTotal, `Split (${splitSummary})`, customerPayload)
        if (inv) {
          triggerSuccessThenFlip(inv)
        }
      } finally {
        setIsProcessing(false)
      }
      return
    }

    const trimmedRef =
      paymentMethod === 'CARD' || paymentMethod === 'QR' || paymentMethod === 'INSTAPAY'
        ? referenceNumber.trim() || undefined
        : undefined

    setIsProcessing(true)
    try {
      const paidAmount = paymentMethod === 'CASH' ? numericTendered : grandTotal
      const inv = await onCompleteSale(paymentMethod, paidAmount, trimmedRef, customerPayload)
      if (inv) {
        triggerSuccessThenFlip(inv)
      }
    } finally {
      setIsProcessing(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  // Dynamic fixed receipt URL scoped to this merchant and branch
  const fixedReceiptUrl = branch
    ? `${window.location.origin}/receipt?merchantId=${merchant.id}&branchId=${branch.id}`
    : `${window.location.origin}/receipt?merchantId=${merchant.id}`

  const isFlippedToReceipt = stage === 'receipt' && !!completedInvoice
  const displayTotal = Number(completedInvoice?.grandTotal ?? grandTotal)

  return (
    <>
      <style>{`
        @keyframes posScaleDot {
          0%, 100% { transform: scale(0.65); opacity: 0.35; }
          50% { transform: scale(1.35); opacity: 1; }
        }
        @keyframes posRingExpand {
          0% { transform: scale(0.75); opacity: 0.7; }
          100% { transform: scale(1.75); opacity: 0; }
        }
        @keyframes posSuccessPop {
          0% { transform: scale(0.5); opacity: 0; }
          65% { transform: scale(1.12); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes posCheckStroke {
          0% {
            stroke-dashoffset: 1;
            opacity: 0;
          }
          12% {
            opacity: 1;
          }
          100% {
            stroke-dashoffset: 0;
            opacity: 1;
          }
        }
        @keyframes posCheckScale {
          0% {
            transform: scale(0.82);
          }
          65% {
            transform: scale(1.06);
          }
          100% {
            transform: scale(1);
          }
        }
        @keyframes posSuccessFadeUp {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .pos-check-svg {
          animation: posCheckScale 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .pos-check-draw {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: posCheckStroke 0.55s cubic-bezier(0.65, 0, 0.35, 1) 0.08s forwards;
        }
        .pos-success-text {
          opacity: 0;
          animation: posSuccessFadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) 0.25s forwards;
        }
        .pos-success-meta {
          opacity: 0;
          animation: posSuccessFadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) 0.38s forwards;
        }
        .pos-flip-scene {
          perspective: 1800px;
        }
        .pos-flip-card {
          position: relative;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .pos-flip-card.is-flipped {
          transform: rotateY(180deg);
        }
        .pos-flip-face {
          position: absolute;
          inset: 0;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .pos-flip-back {
          transform: rotateY(180deg);
        }
      `}</style>

      <Dialog open={isOpen} onOpenChange={(open) => !open && !completedInvoice && onClose()}>
        <DialogContent
          dir='ltr'
          className='!max-w-[100vw] !w-screen !h-[100dvh] !max-h-[100dvh] !rounded-none border-0 lg:!max-w-[72vw] lg:!w-[72vw] lg:!h-[80vh] lg:!max-h-[80vh] lg:!rounded-[26px] lg:border border-[#e8ece8] dark:border-neutral-800 p-3 sm:p-5 shadow-2xl overflow-hidden flex flex-col bg-white dark:bg-[#1E1F20] text-[#101410] dark:text-neutral-100'
        >
          {/* Responsive Split: Mobile = Vertical Scrollable | Desktop (lg+) = Exact 50/50 Left Green + Right Form */}
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5 flex-1 min-h-0 h-full overflow-y-auto lg:overflow-hidden'>
            {/* ═══════════════════════════════════════════════════════════════ */}
            {/* LEFT HALF (Top on Mobile): Full Bold Green Amount Display → Success → 3D Flip Receipt */}
            {/* ═══════════════════════════════════════════════════════════════ */}
            <div
              className={`pos-flip-scene shrink-0 lg:h-full ${
                stage === 'receipt'
                  ? 'min-h-[420px] sm:min-h-[480px] lg:min-h-0'
                  : stage === 'success'
                    ? 'min-h-[300px] lg:min-h-0'
                    : 'min-h-[168px] sm:min-h-[200px] lg:min-h-0'
              }`}
            >
              <div className={`pos-flip-card ${isFlippedToReceipt ? 'is-flipped' : ''}`}>
                {/* ── FRONT FACE: Full Strong Green Background + Black Amount Due / Success ── */}
                <div
                  dir={dir}
                  className='pos-flip-face rounded-[20px] sm:rounded-[24px] border-2 border-[#3EEA85] bg-gradient-to-br from-[#00d632] via-[#00c42e] to-[#00ad28] text-black shadow-[0_12px_48px_rgba(0,196,48,0.25)] flex flex-col justify-between p-4 sm:p-8 lg:p-10 overflow-hidden'
                >
                  {/* Top Bar: Branch & Payment Mode */}
                  <div className='flex items-center justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='text-sm font-black text-black truncate'>
                        {merchant.name}
                      </p>
                      <p className='text-xs font-bold text-black/70 truncate'>
                        {branch?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')}
                      </p>
                    </div>

                    <span className='text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1 rounded-full border border-black/20 bg-black/10 text-black shrink-0'>
                      {stage === 'success'
                        ? isAr
                          ? 'تم الدفع ✓'
                          : 'Paid ✓'
                        : isSplitMode
                          ? isAr
                            ? 'دفع مقسّم'
                            : 'Split'
                          : paymentMethod}
                    </span>
                  </div>

                  {/* CENTER STAGE: Clean Black Amount Due OR Payment Success */}
                  <div className='flex-1 flex flex-col items-center justify-center text-center relative my-4'>
                    {stage === 'success' ? (
                      <div className='flex flex-col items-center justify-center space-y-5'>
                        <svg
                          viewBox='0 0 80 80'
                          fill='none'
                          aria-hidden='true'
                          className='size-24 sm:size-28 text-black overflow-visible pos-check-svg'
                        >
                          <path
                            d='M16 42.5L32.5 58.5L65 23'
                            pathLength={1}
                            stroke='currentColor'
                            strokeWidth='3.5'
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            className='pos-check-draw'
                          />
                        </svg>

                        <div className='space-y-1.5 pos-success-text'>
                          <h2
                            dir='ltr'
                            className='text-4xl sm:text-5xl font-light text-black tracking-[0.04em]'
                          >
                            Success
                          </h2>
                          <p className='text-xs sm:text-sm font-light text-black/70'>
                            {isAr ? 'جاري عرض الفاتورة...' : 'Opening your invoice...'}
                          </p>
                        </div>

                        <div
                          dir='ltr'
                          className='pos-success-meta px-4 py-1.5 rounded-full bg-black/10 border border-black/15 font-mono text-xs sm:text-sm font-medium text-black/85'
                        >
                          #{completedInvoice?.invoiceNumber} · {displayTotal.toFixed(2)} LE.
                        </div>
                      </div>
                    ) : (
                      <div className='flex flex-col items-center justify-center w-full space-y-4'>
                        {/* Label */}
                        <span className='text-xs sm:text-sm font-extrabold uppercase tracking-[0.22em] text-black/70'>
                          {isAr ? 'المبلغ المطلوب دفعه' : 'Total Amount Due'}
                        </span>

                        {/* Centered Black Amount with LE. */}
                        <div className='relative flex items-center justify-center'>
                          <div
                            dir='ltr'
                            className='font-mono text-[42px] sm:text-[50px] xl:text-[66px] leading-none font-black tracking-tight text-black flex items-baseline justify-center'
                          >
                            <span>{grandTotal.toFixed(2)}</span>
                            <span className='text-[21px] sm:text-[26px] xl:text-[34px] font-black text-black/80 ms-2'>
                              LE.
                            </span>
                          </div>
                        </div>

                        {(pricing.discountTotal > 0 || pricing.feeBreakdowns.length > 0) && (
                          <div className='flex flex-wrap items-center justify-center gap-1.5 max-w-sm'>
                            {pricing.discountTotal > 0 && (
                              <span
                                dir='ltr'
                                className='px-2.5 py-1 rounded-full bg-black/15 border border-black/15 text-[11px] font-mono font-bold text-black'
                              >
                                {isAr ? 'خصم' : 'Disc'} -{pricing.discountTotal.toFixed(2)}
                              </span>
                            )}
                            {pricing.feeBreakdowns.map((fee) => (
                              <span
                                key={fee.id}
                                dir='ltr'
                                className='px-2.5 py-1 rounded-full bg-black/10 border border-black/15 text-[11px] font-mono font-bold text-black/90'
                              >
                                {fee.name} ({fee.type === 'PERCENTAGE' ? `${fee.value}%` : `E£${fee.value}`}): +{fee.amount.toFixed(2)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom Footer Info inside Left Green Panel */}
                  <div className='pt-4 border-t border-black/15 flex items-center justify-between gap-3 text-xs sm:text-sm'>
                    <div className='flex items-center gap-2 text-black/75 font-bold'>
                      <span>{isAr ? 'عدد الأصناف:' : 'Items:'}</span>
                      <span className='font-mono font-black text-black'>
                        {cartItems.length}
                      </span>
                    </div>

                    {!isSplitMode && paymentMethod === 'CASH' && changeDue > 0 ? (
                      <div className='flex items-center gap-1.5 font-bold'>
                        <span className='text-black/75'>
                          {isAr ? 'الباقي للعميل:' : 'Change:'}
                        </span>
                        <span dir='ltr' className='font-mono font-black text-black bg-black/10 px-2.5 py-0.5 rounded-full'>
                          {changeDue.toFixed(2)} LE.
                        </span>
                      </div>
                    ) : isSplitMode && splitRemaining > 0.01 ? (
                      <div className='flex items-center gap-1.5 font-bold'>
                        <span className='text-black'>
                          {isAr ? 'متبقي:' : 'Remaining:'}
                        </span>
                        <span dir='ltr' className='font-mono font-black text-white bg-rose-600 px-2.5 py-0.5 rounded-full'>
                          {splitRemaining.toFixed(2)} LE.
                        </span>
                      </div>
                    ) : (
                      <span className='text-xs font-bold text-black/80'>
                        {isAr ? 'في انتظار التأكيد...' : 'Ready to confirm'}
                      </span>
                    )}
                  </div>
                </div>

                {/* ── BACK FACE: Flipped Live Invoice Preview ── */}
                <div
                  dir={dir}
                  className='pos-flip-face pos-flip-back rounded-[22px] border-2 border-[#00d632] dark:border-[#3EEA85] bg-[#f3f5f3] dark:bg-[#131314] flex flex-col overflow-hidden'
                >
                  {/* Receipt Preview Top Strip */}
                  <div className='px-4 py-3 bg-white dark:bg-[#1E1F20] border-b border-[#e8ece8] dark:border-neutral-800 flex items-center justify-between gap-2 shrink-0'>
                    <div className='flex items-center gap-2 min-w-0'>
                      <div className='size-7 rounded-lg bg-[#00d632]/15 text-[#059624] dark:text-[#3EEA85] flex items-center justify-center shrink-0'>
                        <Receipt className='size-4' />
                      </div>
                      <div className='min-w-0'>
                        <p className='text-xs font-black text-[#101410] dark:text-white truncate'>
                          {isGiftReceipt
                            ? isAr
                              ? 'إيصال هدية'
                              : 'Gift Receipt'
                            : isAr
                              ? 'معاينة الفاتورة'
                              : 'Invoice Preview'}
                        </p>
                        {completedInvoice && (
                          <p className='text-[10px] font-mono font-bold text-[#7a827b] dark:text-neutral-400 truncate'>
                            #{completedInvoice.invoiceNumber}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className='text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-[#00d632]/15 text-[#059624] dark:text-[#3EEA85] shrink-0'>
                      {isAr ? 'تم الإصدار ✓' : 'Issued ✓'}
                    </span>
                  </div>

                  {/* Scrollable Customized Invoice View */}
                  <div
                    id='pos-thermal-receipt'
                    className='flex-1 overflow-y-auto p-4 flex justify-center items-start'
                  >
                    {completedInvoice && (
                      <CustomizedInvoiceView
                        invoice={completedInvoice}
                        template={template}
                        merchant={merchant}
                        branch={branch}
                        cashierName={cashier.name}
                        isGiftReceipt={isGiftReceipt}
                        className='shadow-lg overflow-hidden !max-w-[380px] w-full'
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════════ */}
            {/* RIGHT HALF (Bottom on Mobile): Checkout Form / Post-Payment Controls */}
            {/* ═══════════════════════════════════════════════════════════════ */}
            <div dir={dir} className='flex flex-col min-h-0 lg:h-full lg:overflow-hidden'>
              {!completedInvoice ? (
                <>
                  <DialogHeader className='text-start shrink-0 pb-3 border-b border-[#e8ece8] dark:border-neutral-800'>
                    <DialogTitle className='text-lg font-black text-[#101410] dark:text-white'>
                      {isAr ? 'إتمام عملية الدفع' : 'Complete Payment'}
                    </DialogTitle>
                  </DialogHeader>

                  {/* Scrollable Checkout Controls */}
                  <div className='flex-1 overflow-y-auto py-4 pe-1 space-y-3.5 text-xs'>
                    {/* Single Payment vs Split Payment Mode Switch */}
                    <div className='grid grid-cols-2 gap-1.5 p-1 rounded-[12px] bg-[#f2f5f2] dark:bg-[#282A2C] border border-[#e8ece8] dark:border-neutral-800'>
                      <button
                        type='button'
                        onClick={() => setIsSplitMode(false)}
                        className={`h-8 rounded-[9px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          !isSplitMode
                            ? 'bg-[#101410] text-white dark:bg-white dark:text-black shadow-xs'
                            : 'text-[#59635a] dark:text-neutral-300 hover:text-[#101410] dark:hover:text-white'
                        }`}
                      >
                        <CreditCard className='size-3.5' />
                        <span>{isAr ? 'طريقة دفع واحدة' : 'Single Payment'}</span>
                      </button>
                      <button
                        type='button'
                        onClick={() => {
                          setIsSplitMode(true)
                          if (splitEntries.length < 2) {
                            setSplitEntries(buildDefaultSplits(grandTotal))
                          }
                        }}
                        className={`h-8 rounded-[9px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isSplitMode
                            ? 'bg-[#101410] text-white dark:bg-white dark:text-black shadow-xs'
                            : 'text-[#59635a] dark:text-neutral-300 hover:text-[#101410] dark:hover:text-white'
                        }`}
                      >
                        <Split className='size-3.5' />
                        <span>{isAr ? 'تقسيم الفاتورة' : 'Split Payment'}</span>
                      </button>
                    </div>

                    {isSplitMode ? (
                      /* ── Split Payment Builder ── */
                      <div className='space-y-2.5 bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 p-3.5 rounded-[14px]'>
                        <div className='flex items-center justify-between gap-2'>
                          <span className='font-extrabold text-[#101410] dark:text-white text-xs'>
                            {isAr ? 'توزيع المبلغ على طرق الدفع:' : 'Split across payment methods:'}
                          </span>
                          <button
                            type='button'
                            onClick={handleAddSplitRow}
                            className='h-7 px-2.5 rounded-lg bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-700 hover:border-[#101410] dark:hover:border-neutral-500 text-[11px] font-bold text-[#101410] dark:text-neutral-100 flex items-center gap-1 cursor-pointer transition-colors'
                          >
                            <Plus className='size-3' />
                            <span>{isAr ? 'إضافة طريقة' : 'Add method'}</span>
                          </button>
                        </div>

                        <div className='space-y-2'>
                          {splitEntries.map((entry, idx) => (
                            <div
                              key={entry.id}
                              className='p-2.5 rounded-[11px] bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 space-y-2'
                            >
                              <div className='flex items-center gap-2'>
                                <select
                                  value={entry.method}
                                  onChange={(e) =>
                                    handleUpdateSplitRow(entry.id, {
                                      method: e.target.value as SinglePaymentMethod,
                                    })
                                  }
                                  className='h-9 rounded-lg border border-[#e8ece8] dark:border-neutral-700 bg-[#f7f9f7] dark:bg-[#242628] px-2.5 text-xs font-extrabold text-[#101410] dark:text-white cursor-pointer shrink-0'
                                >
                                  <option value='CASH'>{isAr ? 'نقداً (Cash)' : 'Cash'}</option>
                                  <option value='CARD'>{isAr ? 'بطاقة (Card)' : 'Card'}</option>
                                  <option value='QR'>QR</option>
                                  <option value='INSTAPAY'>Instapay</option>
                                </select>

                                <div className='relative flex-1'>
                                  <span className='absolute start-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#7a827b] dark:text-neutral-400 font-bold'>
                                    E£
                                  </span>
                                  <Input
                                    type='number'
                                    step='any'
                                    min='0'
                                    dir='ltr'
                                    value={entry.amount}
                                    onChange={(e) =>
                                      handleUpdateSplitRow(entry.id, { amount: e.target.value })
                                    }
                                    placeholder='0.00'
                                    className='ps-8 h-9 text-sm font-mono font-black rounded-lg bg-white dark:bg-[#242628] border-[#e8ece8] dark:border-neutral-700 text-[#101410] dark:text-white'
                                  />
                                </div>

                                <button
                                  type='button'
                                  onClick={() => handleFillSplitRemaining(entry.id)}
                                  className='h-9 px-2 rounded-lg bg-[#f2f5f2] dark:bg-[#282A2C] hover:bg-[#e8ece8] dark:hover:bg-[#323538] text-[10px] font-extrabold text-[#101410] dark:text-neutral-200 cursor-pointer shrink-0 transition-colors'
                                  title={isAr ? 'تعبئة المتبقي في هذا الصف' : 'Fill remaining amount'}
                                >
                                  {isAr ? 'المتبقي' : 'Fill'}
                                </button>

                                {splitEntries.length > 2 && (
                                  <button
                                    type='button'
                                    onClick={() => handleRemoveSplitRow(entry.id)}
                                    className='size-9 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#7a827b] hover:text-rose-600 dark:text-neutral-400 flex items-center justify-center cursor-pointer shrink-0'
                                    title={isAr ? `حذف دفعة ${idx + 1}` : `Remove split ${idx + 1}`}
                                  >
                                    <Trash2 className='size-3.5' />
                                  </button>
                                )}
                              </div>

                              {entry.method !== 'CASH' && (
                                <div className='relative'>
                                  <Hash className='size-3.5 text-[#7a827b] dark:text-neutral-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none' />
                                  <Input
                                    type='text'
                                    dir='ltr'
                                    value={entry.referenceNumber || ''}
                                    onChange={(e) =>
                                      handleUpdateSplitRow(entry.id, {
                                        referenceNumber: e.target.value,
                                      })
                                    }
                                    placeholder={
                                      isAr
                                        ? 'رقم المرجع (اختياري)...'
                                        : 'Reference # (optional)...'
                                    }
                                    className='ps-8 h-8 text-[11px] font-mono rounded-lg bg-[#fafbfa] dark:bg-[#242628] border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white'
                                  />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className='pt-2 border-t border-[#e8ece8] dark:border-neutral-800 flex items-center justify-between text-xs'>
                          <div className='flex items-center gap-1.5'>
                            <span className='text-[#7a827b] dark:text-neutral-400'>
                              {isAr ? 'إجمالي المدفوع:' : 'Total Paid:'}
                            </span>
                            <span dir='ltr' className='font-mono font-black text-[#101410] dark:text-white'>
                              E£ {splitPaidTotal.toFixed(2)}
                            </span>
                          </div>

                          {splitRemaining > 0.01 ? (
                            <span dir='ltr' className='font-mono font-black text-rose-600 dark:text-rose-400'>
                              {isAr ? 'متبقي: ' : 'Left: '}E£ {splitRemaining.toFixed(2)}
                            </span>
                          ) : splitChange > 0.01 ? (
                            <span dir='ltr' className='font-mono font-black text-[#101410] dark:text-white'>
                              {isAr ? 'باقي للعميل: ' : 'Change: '}E£ {splitChange.toFixed(2)}
                            </span>
                          ) : (
                            <span className='font-extrabold text-[#101410] dark:text-white'>
                              {isAr ? 'مكتمل ✓' : 'Balanced ✓'}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Payment Methods */}
                        <div>
                          <label className='text-[#7a827b] dark:text-neutral-400 block mb-2 font-bold uppercase tracking-wider text-[11px]'>
                            {isAr ? 'طريقة الدفع:' : 'Payment Method:'}
                          </label>
                          <div className='grid grid-cols-4 gap-2.5'>
                            <button
                              type='button'
                              onClick={() => setPaymentMethod('CASH')}
                              className={`p-3 rounded-[10px] border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                                paymentMethod === 'CASH'
                                  ? 'border-2 border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10 text-[#101410] dark:text-white font-extrabold shadow-xs'
                                  : 'border border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#242628] text-[#606a61] dark:text-neutral-300 hover:border-[#101410]/40 dark:hover:border-neutral-600'
                              }`}
                            >
                              <Banknote className='size-5' />
                              <span>{isAr ? 'نقداً' : 'Cash'}</span>
                            </button>

                            <button
                              type='button'
                              onClick={() => setPaymentMethod('CARD')}
                              className={`p-3 rounded-[10px] border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                                paymentMethod === 'CARD'
                                  ? 'border-2 border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10 text-[#101410] dark:text-white font-extrabold shadow-xs'
                                  : 'border border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#242628] text-[#606a61] dark:text-neutral-300 hover:border-[#101410]/40 dark:hover:border-neutral-600'
                              }`}
                            >
                              <CreditCard className='size-5' />
                              <span>{isAr ? 'بطاقة' : 'Card'}</span>
                            </button>

                            <button
                              type='button'
                              onClick={() => setPaymentMethod('QR')}
                              className={`p-3 rounded-[10px] border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                                paymentMethod === 'QR'
                                  ? 'border-2 border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10 text-[#101410] dark:text-white font-extrabold shadow-xs'
                                  : 'border border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#242628] text-[#606a61] dark:text-neutral-300 hover:border-[#101410]/40 dark:hover:border-neutral-600'
                              }`}
                            >
                              <QrCode className='size-5' />
                              <span>QR</span>
                            </button>

                            <button
                              type='button'
                              onClick={() => setPaymentMethod('INSTAPAY')}
                              className={`p-3 rounded-[10px] border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                                paymentMethod === 'INSTAPAY'
                                  ? 'border-2 border-[#101410] dark:border-white bg-[#101410] dark:bg-white text-white dark:text-black font-black shadow-xs'
                                  : 'border border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#242628] text-[#606a61] dark:text-neutral-300 hover:border-[#101410]/40 dark:hover:border-neutral-600'
                              }`}
                            >
                              <Zap className='size-5' />
                              <span>Instapay</span>
                            </button>
                          </div>
                        </div>

                        {/* Cash Tender Calculation */}
                        {paymentMethod === 'CASH' && (
                          <div className='space-y-3 bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 p-3.5 rounded-[14px]'>
                            <div className='flex items-center justify-between'>
                              <label className='font-bold text-[#101410] dark:text-neutral-100'>
                                {isAr ? 'المبلغ المستلم من العميل:' : 'Amount Received:'}
                              </label>
                              <button
                                type='button'
                                onClick={() => setTenderedAmount(grandTotal.toFixed(2))}
                                className='h-6 text-[11px] text-[#101410] dark:text-neutral-200 hover:bg-[#e8ece8] dark:hover:bg-neutral-800 px-2 rounded-md font-extrabold cursor-pointer transition-colors'
                              >
                                {isAr ? 'المبلغ بالضبط' : 'Exact Amount'}
                              </button>
                            </div>

                            <div className='relative'>
                              <span className='absolute start-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[#7a827b] dark:text-neutral-400 font-bold'>
                                E£
                              </span>
                              <Input
                                type='number'
                                step='any'
                                value={tenderedAmount}
                                onChange={(e) => setTenderedAmount(e.target.value)}
                                className='ps-10 h-11 text-lg font-mono font-black rounded-[10px] bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white focus-visible:border-[#101410] dark:focus-visible:border-neutral-400 shadow-2xs'
                              />
                            </div>

                            <div className='flex items-center gap-2'>
                              {[50, 100, 200, 500].map((val) => (
                                <button
                                  key={val}
                                  type='button'
                                  onClick={() => handleQuickAddCash(val)}
                                  className='flex-1 py-1.5 rounded-[8px] bg-white dark:bg-[#1E1F20] hover:bg-[#f0f3f0] dark:hover:bg-[#282A2C] active:scale-95 text-xs font-mono font-bold text-[#101410] dark:text-neutral-100 border border-[#e8ece8] dark:border-neutral-800 transition-all cursor-pointer'
                                >
                                  +{val}
                                </button>
                              ))}
                            </div>

                            <div className='pt-2 border-t border-[#e8ece8] dark:border-neutral-800 flex items-center justify-between'>
                              <span className='text-[#7a827b] dark:text-neutral-400'>
                                {isAr ? 'المتبقي للعميل (الباقي):' : 'Change Due:'}
                              </span>
                              <span
                                dir='ltr'
                                className={`text-base font-mono font-black ${
                                  changeDue > 0 ? 'text-[#101410] dark:text-white' : 'text-[#7a827b] dark:text-neutral-400'
                                }`}
                              >
                                E£ {changeDue.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Transaction Reference Number for Card / QR / Instapay */}
                        {(paymentMethod === 'CARD' || paymentMethod === 'QR' || paymentMethod === 'INSTAPAY') && (
                          <div className='space-y-2 bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 p-3.5 rounded-[14px]'>
                            <label
                              htmlFor='pos-payment-reference'
                              className='font-bold text-[#101410] dark:text-neutral-100 flex items-center justify-between gap-2'
                            >
                              <span>
                                {isAr ? 'رقم مرجع العملية (Reference Number):' : 'Transaction Reference Number:'}
                              </span>
                              <span className='text-[10px] font-semibold text-[#7a827b] dark:text-neutral-400'>
                                {paymentMethod === 'CARD'
                                  ? isAr ? 'بطاقة' : 'Card'
                                  : paymentMethod === 'QR'
                                    ? 'QR'
                                    : 'Instapay'}
                              </span>
                            </label>
                            <div className='relative'>
                              <Hash className='size-4 text-[#7a827b] dark:text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none' />
                              <Input
                                id='pos-payment-reference'
                                type='text'
                                dir='ltr'
                                value={referenceNumber}
                                onChange={(e) => setReferenceNumber(e.target.value)}
                                placeholder={
                                  isAr
                                    ? 'مثال: REF-948201 أو رقم الإيصال'
                                    : 'e.g. REF-948201 / Receipt #...'
                                }
                                className='ps-9 h-10 text-sm font-mono font-bold rounded-[10px] bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white focus-visible:border-[#101410] dark:focus-visible:border-neutral-400 shadow-2xs'
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* Customer Info (Optional) */}
                    <div className='p-3.5 rounded-[14px] bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 space-y-2.5'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='font-bold text-[#101410] dark:text-neutral-100 text-[11px]'>
                          {isAr ? 'بيانات العميل (اختياري):' : 'Customer Info (Optional):'}
                        </span>
                        {isLookingUpClient ? (
                          <span className='inline-flex items-center gap-1 text-[10px] font-semibold text-[#7a827b] dark:text-neutral-400'>
                            <BrandLoader className='size-3.5' />
                            {isAr ? 'جاري البحث عن الاسم...' : 'Looking up name...'}
                          </span>
                        ) : clientLookupSource ? (
                          <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f2f5f2] dark:bg-neutral-800 text-[#101410] dark:text-neutral-200'>
                            {clientLookupSource === 'db'
                              ? isAr
                                ? 'عميل مسجل ✓'
                                : 'Returning Client ✓'
                              : isAr
                                ? 'تم جلب الاسم ✓'
                                : 'Name Found ✓'}
                          </span>
                        ) : null}
                      </div>

                      <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                        <div className='relative'>
                          <Phone className='size-3.5 text-[#7a827b] dark:text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none' />
                          <Input
                            type='tel'
                            dir='ltr'
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder={isAr ? 'رقم الهاتف (010...)' : 'Phone (010...)'}
                            className='ps-8 h-9 text-xs font-mono font-semibold rounded-[10px] bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white focus-visible:border-[#101410] dark:focus-visible:border-neutral-400'
                          />
                        </div>
                        <div className='relative'>
                          <UserIcon className='size-3.5 text-[#7a827b] dark:text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none' />
                          <Input
                            type='text'
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder={isAr ? 'اسم العميل' : 'Customer Name'}
                            className='ps-8 h-9 text-xs font-semibold rounded-[10px] bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white focus-visible:border-[#101410] dark:focus-visible:border-neutral-400'
                          />
                        </div>
                      </div>
                    </div>

                    {/* WhatsApp Receipt Option (Right inside Checkout Form!) */}
                    <label
                      htmlFor='pos-whatsapp-receipt-toggle'
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-[14px] border cursor-pointer transition-all ${
                        autoSendWhatsApp
                          ? 'border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10'
                          : 'border-[#e8ece8] dark:border-neutral-800 bg-[#fafbfa] dark:bg-[#242628] hover:border-[#101410]/40 dark:hover:border-neutral-700'
                      }`}
                    >
                      <div className='flex items-center gap-2.5 min-w-0'>
                        <div
                          className={`size-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            autoSendWhatsApp
                              ? 'bg-[#101410] text-white dark:bg-white dark:text-black'
                              : 'bg-white dark:bg-[#1E1F20] text-[#59635a] dark:text-neutral-300 border border-[#e8ece8] dark:border-neutral-800'
                          }`}
                        >
                          <MessageCircle className='size-4' />
                        </div>
                        <div className='min-w-0'>
                          <div className='flex items-center gap-2'>
                            <p className='text-xs font-extrabold text-[#101410] dark:text-white leading-tight'>
                              {isAr ? 'إرسال ريسيت واتساب (WhatsApp Receipt)' : 'WhatsApp Receipt'}
                            </p>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                waStatus === 'connected'
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#3EEA85]'
                                  : 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                              }`}
                            >
                              {waStatus === 'connected'
                                ? isAr
                                  ? 'متصل ✓'
                                  : 'Connected'
                                : isAr
                                  ? 'غير مربوط'
                                  : 'Not linked'}
                            </span>
                          </div>
                          <p className='text-[11px] text-[#7a827b] dark:text-neutral-400 mt-0.5 leading-snug'>
                            {isAr
                              ? 'إرسال الفاتورة PDF تلقائياً لرقم العميل بمجرد تأكيد الدفع'
                              : 'Auto-send PDF receipt to customer phone upon confirmation'}
                          </p>
                        </div>
                      </div>
                      <Switch
                        id='pos-whatsapp-receipt-toggle'
                        checked={autoSendWhatsApp}
                        onCheckedChange={setAutoSendWhatsApp}
                        className='shrink-0'
                      />
                    </label>

                    {/* Gift Receipt Toggle Option */}
                    <label
                      htmlFor='pos-gift-receipt-toggle'
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-[14px] border cursor-pointer transition-all ${
                        isGiftReceipt
                          ? 'border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10'
                          : 'border-[#e8ece8] dark:border-neutral-800 bg-[#fafbfa] dark:bg-[#242628] hover:border-[#101410]/40 dark:hover:border-neutral-700'
                      }`}
                    >
                      <div className='flex items-center gap-2.5 min-w-0'>
                        <div
                          className={`size-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isGiftReceipt
                              ? 'bg-[#101410] text-white dark:bg-white dark:text-black'
                              : 'bg-white dark:bg-[#1E1F20] text-[#59635a] dark:text-neutral-300 border border-[#e8ece8] dark:border-neutral-800'
                          }`}
                        >
                          <Gift className='size-4' />
                        </div>
                        <div className='min-w-0'>
                          <p className='text-xs font-extrabold text-[#101410] dark:text-white leading-tight'>
                            {isAr ? 'إيصال هدية (Gift Receipt)' : 'Gift Receipt'}
                          </p>
                          <p className='text-[11px] text-[#7a827b] dark:text-neutral-400 mt-0.5 leading-snug'>
                            {isAr
                              ? 'إخفاء الأسعار والإجمالي من الإيصال المطبوع وملف الواتساب'
                              : 'Hide prices & totals on printed and WhatsApp receipt'}
                          </p>
                        </div>
                      </div>
                      <Switch
                        id='pos-gift-receipt-toggle'
                        checked={isGiftReceipt}
                        onCheckedChange={setIsGiftReceipt}
                        className='shrink-0'
                      />
                    </label>

                    {/* Order Quick Summary */}
                    <div className='p-3.5 rounded-[12px] bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 space-y-1.5 text-xs text-[#7a827b] dark:text-neutral-400'>
                      <div className='flex justify-between'>
                        <span>{isAr ? 'الفرع:' : 'Branch:'}</span>
                        <span className='text-[#101410] dark:text-neutral-100 font-bold'>
                          {branch?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')}
                        </span>
                      </div>
                      <div className='flex justify-between'>
                        <span>{isAr ? 'الكاشير المسؤول:' : 'Cashier:'}</span>
                        <span className='text-[#101410] dark:text-neutral-100 font-bold'>{cashier.name}</span>
                      </div>
                      <div className='flex justify-between'>
                        <span>{isAr ? 'عدد الأصناف:' : 'Items:'}</span>
                        <span className='text-[#101410] dark:text-neutral-100 font-mono font-bold'>
                          {isAr ? `${cartItems.length} صنف` : `${cartItems.length} items`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Sticky Bottom Checkout Actions */}
                  <div className='flex items-center gap-3 pt-3 border-t border-[#e8ece8] dark:border-neutral-800 shrink-0'>
                    <button
                      type='button'
                      onClick={onClose}
                      className='flex-1 h-12 rounded-[11px] border border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#242628] hover:bg-[#f0f3f0] dark:hover:bg-[#282A2C] text-[#59635a] dark:text-neutral-200 font-bold cursor-pointer transition-colors'
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type='button'
                      disabled={!isTenderSufficient || isProcessing}
                      onClick={handleConfirmCheckout}
                      className='flex-[2] h-12 rounded-[11px] bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-sm shadow-sm disabled:opacity-40 cursor-pointer transition-all'
                    >
                      {isProcessing
                        ? isAr
                          ? 'جاري الإصدار...'
                          : 'Processing...'
                        : isAr
                          ? 'تأكيد وحفظ الفاتورة'
                          : 'Confirm & Save Invoice'}
                    </button>
                  </div>
                </>
              ) : (
                /* ── POST-CONFIRM RIGHT PANEL: Success Summary + WhatsApp + Gift + Live Link + Actions ── */
                <div className='flex flex-col justify-between h-full min-h-0'>
                  <div className='flex-1 overflow-y-auto space-y-3.5 pe-1'>
                    {/* Success Header */}
                    <div className='flex items-center gap-3 p-4 rounded-[16px] bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800'>
                      <div className='size-11 rounded-full bg-[#00d632]/15 text-[#059624] dark:text-[#3EEA85] flex items-center justify-center shrink-0'>
                        <CheckCircle2 className='size-6' />
                      </div>
                      <div className='min-w-0 flex-1'>
                        <h3 className='text-base font-black text-[#101410] dark:text-white leading-tight'>
                          {isAr ? 'تم تسجيل العملية بنجاح!' : 'Order Completed!'}
                        </h3>
                        <p className='text-xs text-[#7a827b] dark:text-neutral-400 mt-0.5 truncate'>
                          {isAr ? 'فاتورة ' : 'Invoice '}
                          <span className='font-mono font-bold text-[#101410] dark:text-white'>
                            #{completedInvoice.invoiceNumber}
                          </span>
                        </p>
                      </div>
                      <div className='text-end shrink-0'>
                        <span
                          dir='ltr'
                          className='inline-block font-mono font-black text-sm px-2.5 py-1 rounded-lg bg-[#f2f5f2] dark:bg-neutral-800 text-[#101410] dark:text-white'
                        >
                          E£ {displayTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Branch / Cashier / Items Recap */}
                    <div className='p-3.5 rounded-[14px] bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 space-y-1.5 text-xs text-[#7a827b] dark:text-neutral-400'>
                      <div className='flex justify-between'>
                        <span>{isAr ? 'الفرع:' : 'Branch:'}</span>
                        <span className='text-[#101410] dark:text-neutral-100 font-bold'>
                          {branch?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')}
                        </span>
                      </div>
                      <div className='flex justify-between'>
                        <span>{isAr ? 'الكاشير المسؤول:' : 'Cashier:'}</span>
                        <span className='text-[#101410] dark:text-neutral-100 font-bold'>{cashier.name}</span>
                      </div>
                      <div className='flex justify-between'>
                        <span>{isAr ? 'عدد الأصناف:' : 'Items:'}</span>
                        <span className='text-[#101410] dark:text-neutral-100 font-mono font-bold'>
                          {isAr ? `${cartItems.length} صنف` : `${cartItems.length} items`}
                        </span>
                      </div>
                    </div>

                    {/* Quick Gift Receipt Mode Switch */}
                    <label
                      htmlFor='pos-receipt-gift-switch'
                      className={`flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-[14px] border cursor-pointer transition-all ${
                        isGiftReceipt
                          ? 'border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10'
                          : 'border-[#e8ece8] dark:border-neutral-800 bg-[#fafbfa] dark:bg-[#242628]'
                      }`}
                    >
                      <div className='flex items-center gap-2 min-w-0'>
                        <Gift className='size-4 text-[#101410] dark:text-white shrink-0' />
                        <span className='text-xs font-extrabold text-[#101410] dark:text-white'>
                          {isAr ? 'إيصال هدية (بدون أسعار)' : 'Gift Receipt (Hide Prices)'}
                        </span>
                      </div>
                      <Switch
                        id='pos-receipt-gift-switch'
                        checked={isGiftReceipt}
                        onCheckedChange={(checked) => {
                          setIsGiftReceipt(checked)
                          if (waSentTo) setWaSentTo(null)
                        }}
                        className='shrink-0'
                      />
                    </label>

                    {/* Direct Send Receipt PDF via WhatsApp Box */}
                    <div className='bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 rounded-[16px] p-3.5 space-y-2.5 text-xs w-full min-w-0'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='font-bold text-[#101410] dark:text-neutral-100 flex items-center gap-1.5 min-w-0'>
                          <MessageCircle className='size-4 text-[#101410] dark:text-neutral-200 shrink-0' />
                          <span className='truncate'>
                            {isAr ? 'إرسال الفاتورة PDF واتساب' : 'Send PDF via WhatsApp'}
                          </span>
                        </span>
                        {waStatus === 'connected' ? (
                          <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-[#3EEA85] shrink-0'>
                            {isAr ? 'متصل ✓' : 'Connected ✓'}
                          </span>
                        ) : (
                          <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200/80 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0'>
                            {isAr ? 'غير مربوط' : 'Not linked'}
                          </span>
                        )}
                      </div>

                      <div className='flex items-center gap-2 w-full min-w-0'>
                        <Input
                          type='tel'
                          dir='ltr'
                          placeholder='010XXXXXXXX'
                          value={customerPhone}
                          onChange={(e) => {
                            setCustomerPhone(e.target.value)
                            if (waSentTo) setWaSentTo(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              handleSendWhatsApp()
                            }
                          }}
                          className='h-9 flex-1 text-xs font-mono bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white rounded-xl'
                        />
                        <button
                          type='button'
                          disabled={isSendingWa}
                          onClick={handleSendWhatsApp}
                          className='h-9 px-4 rounded-xl bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-2xs disabled:opacity-50 shrink-0'
                        >
                          {isSendingWa ? (
                            <BrandLoader className='size-4' />
                          ) : waSentTo ? (
                            <Check className='size-3.5' />
                          ) : (
                            <Send className='size-3.5' />
                          )}
                          <span>
                            {isSendingWa
                              ? isAr
                                ? 'جاري الإرسال...'
                                : 'Sending...'
                              : waSentTo
                                ? isAr
                                  ? 'تم الإرسال ✓'
                                  : 'Sent ✓'
                                : isAr
                                  ? 'إرسال PDF'
                                  : 'Send PDF'}
                          </span>
                        </button>
                      </div>

                      {waSentTo && (
                        <p className='text-[11px] font-bold text-[#059624] dark:text-[#3EEA85] leading-snug'>
                          {isAr
                            ? `✓ تم إرسال الفاتورة PDF إلى +${waSentTo}`
                            : `✓ Invoice PDF sent to +${waSentTo}`}
                        </p>
                      )}
                    </div>

                    {/* Live Receipt Screen Link Box */}
                    <div className='bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 rounded-[16px] p-3.5 space-y-2 text-xs w-full min-w-0'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='font-bold text-[#101410] dark:text-neutral-100 truncate text-[11px]'>
                          {isAr ? 'شاشة الفاتورة المباشرة' : 'Live Receipt Screen'}
                        </span>
                        <span className='text-[10px] text-[#59635a] dark:text-neutral-200 bg-[#f2f5f2] dark:bg-neutral-800 px-2 py-0.5 rounded-full font-bold shrink-0'>
                          {isAr ? 'تتحدث تلقائياً' : 'Live'}
                        </span>
                      </div>

                      <div className='flex items-center gap-1.5 bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 rounded-xl p-1 ps-2.5 w-full min-w-0 overflow-hidden'>
                        <span
                          className='font-mono text-[11px] font-semibold text-[#59635a] dark:text-neutral-300 truncate min-w-0 flex-1 text-left'
                          dir='ltr'
                        >
                          {fixedReceiptUrl}
                        </span>

                        <button
                          type='button'
                          onClick={() => {
                            navigator.clipboard.writeText(fixedReceiptUrl)
                            setCopiedLink(true)
                            toast.success(isAr ? 'تم نسخ رابط شاشة الفاتورة!' : 'Receipt link copied!')
                            setTimeout(() => setCopiedLink(false), 2000)
                          }}
                          className='p-1.5 rounded-lg bg-[#f0f3f0] dark:bg-[#282A2C] hover:bg-[#e4eae4] dark:hover:bg-[#262c27] text-[#101410] dark:text-neutral-100 cursor-pointer transition-colors shrink-0'
                          title={isAr ? 'نسخ الرابط' : 'Copy Link'}
                        >
                          {copiedLink ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
                        </button>

                        <a
                          href={fixedReceiptUrl}
                          target='_blank'
                          rel='noreferrer'
                          className='p-1.5 rounded-lg bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black cursor-pointer transition-all shrink-0'
                          title={isAr ? 'فتح الرابط في نافذة جديدة' : 'Open in new tab'}
                        >
                          <ExternalLink className='size-3.5' />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Actions */}
                  <div className='grid grid-cols-2 gap-3 pt-3 border-t border-[#e8ece8] dark:border-neutral-800 shrink-0'>
                    <Button
                      type='button'
                      variant='outline'
                      onClick={handlePrint}
                      className='h-12 rounded-xl border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#242628] hover:bg-slate-100 dark:hover:bg-[#282A2C] text-slate-800 dark:text-neutral-100 font-bold text-xs gap-1.5 shadow-xs cursor-pointer min-w-0'
                    >
                      <Printer className='size-4 shrink-0' />
                      <span className='truncate'>{isAr ? 'طباعة الفاتورة' : 'Print Receipt'}</span>
                    </Button>

                    <Button
                      type='button'
                      onClick={() => {
                        onNewOrder()
                        onClose()
                      }}
                      className='h-12 rounded-xl bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-xs shadow-sm gap-1.5 border-none cursor-pointer min-w-0'
                    >
                      <RotateCcw className='size-4 shrink-0' />
                      <span className='truncate'>{isAr ? 'طلب جديد' : 'New Order'}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
