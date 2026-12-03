import * as React from 'react'
import {
  FileText,
  Printer,
  ExternalLink,
  Copy,
  Check,
  CreditCard,
  Banknote,
  Zap,
  QrCode as QrCodeIcon,
  ArrowLeftRight,
  User,
  Building2,
  Calendar,
  Clock,
  RotateCcw,
  Hash,
  ShoppingBag,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useSaaSStore } from '@/lib/saas-store'
import { useLang } from '@/lib/i18n'
import { getQRCodeSvg } from '@/lib/qr-generator'
import { parseInvoiceMeta } from '@/features/pos/lib/pos-pricing'
import type { Invoice, InvoiceTemplate } from '@/types/saas'
import { toast } from 'sonner'

interface InvoiceDetailsSideSheetProps {
  invoice: Invoice | null
  isOpen: boolean
  onClose: () => void
  template?: InvoiceTemplate | null
  onPrint?: () => void
  onReturn?: (invoice: Invoice) => void
}

export function InvoiceDetailsSideSheet({
  invoice,
  isOpen,
  onClose,
  template,
  onPrint,
  onReturn,
}: InvoiceDetailsSideSheetProps) {
  const { merchants, branches } = useSaaSStore()
  const { dir, t, isAr } = useLang()
  const [copiedLink, setCopiedLink] = React.useState(false)
  const [copiedInvoiceNo, setCopiedInvoiceNo] = React.useState(false)
  const [lanIp, setLanIp] = React.useState<string | null>(null)

  // Fetch host LAN IPv4 address so QR codes scanned by phones always reach this machine on WiFi
  React.useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    fetch('/api/scan/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.lanIp) {
          setLanIp(data.lanIp)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isOpen])

  if (!invoice) return null

  const merchant = merchants.find((m) => m.id === invoice.merchantId) || invoice.merchant
  const branch = branches.find((b) => b.id === invoice.branchId) || invoice.branch

  // Client receipt public URL
  const buildReceiptUrl = () => {
    if (typeof window === 'undefined') return ''
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    const host = isLocalhost && lanIp ? lanIp : window.location.hostname
    const port = window.location.port ? `:${window.location.port}` : ''
    const origin = `${window.location.protocol}//${host}${port}`
    const query = new URLSearchParams()
    query.set('invoiceId', invoice.id)
    if (invoice.merchantId) query.set('merchantId', invoice.merchantId)
    if (invoice.branchId) query.set('branchId', invoice.branchId)
    return `${origin}/receipt?${query.toString()}`
  }

  const receiptUrl = buildReceiptUrl()

  const handleCopyLink = () => {
    if (!receiptUrl) return
    navigator.clipboard.writeText(receiptUrl)
    setCopiedLink(true)
    toast.success(t('تم نسخ رابط الفاتورة للعميل ✓', 'Client receipt link copied ✓'))
    setTimeout(() => setCopiedLink(false), 2000)
  }

  const handleCopyInvoiceNo = () => {
    navigator.clipboard.writeText(invoice.invoiceNumber)
    setCopiedInvoiceNo(true)
    toast.success(t('تم نسخ رقم الفاتورة ✓', 'Invoice number copied ✓'))
    setTimeout(() => setCopiedInvoiceNo(false), 2000)
  }

  // Extract payment reference from notes if present
  const extractReference = (notes?: string | null): string | null => {
    if (!notes) return null
    const refMatch = notes.match(/Ref:\s*([^\n\r]+)/i)
    if (refMatch) return refMatch[1].trim()
    if (notes.startsWith('Split (')) return notes
    if (notes.toLowerCase().includes('ref')) return notes
    return null
  }

  const paymentReference = (invoice as any).paymentReference || extractReference(invoice.notes)

  // Status Badge Helper
  const renderStatusBadge = () => {
    switch (invoice.status) {
      case 'PAID':
        return (
          <Badge className='bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-bold text-xs'>
            {t('مدفوعة', 'PAID')}
          </Badge>
        )
      case 'PARTIALLY_RETURNED':
        return (
          <Badge className='bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 font-bold text-xs'>
            {t('مرتجع جزئي', 'PARTIALLY RETURNED')}
          </Badge>
        )
      case 'REFUNDED':
        return (
          <Badge className='bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30 font-bold text-xs'>
            {t('مستردة بالكامل', 'REFUNDED')}
          </Badge>
        )
      case 'PENDING':
        return (
          <Badge className='bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30 font-bold text-xs'>
            {t('معلقة', 'PENDING')}
          </Badge>
        )
      default:
        return (
          <Badge variant='outline' className='text-xs font-bold'>
            {invoice.status}
          </Badge>
        )
    }
  }

  // Payment Method Badge Helper
  const renderPaymentMethod = () => {
    switch (invoice.paymentMethod) {
      case 'CASH':
        return (
          <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-xs border border-emerald-500/20'>
            <Banknote className='size-3.5' />
            <span>{t('نقداً (Cash)', 'Cash')}</span>
          </div>
        )
      case 'CARD':
        return (
          <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold text-xs border border-blue-500/20'>
            <CreditCard className='size-3.5' />
            <span>{t('بطاقة دفع (Card)', 'Card')}</span>
          </div>
        )
      case 'INSTAPAY':
        return (
          <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-700 dark:text-purple-300 font-bold text-xs border border-purple-500/20'>
            <Zap className='size-3.5 text-purple-600 dark:text-purple-400' />
            <span>{t('إنستا باي (Instapay)', 'Instapay')}</span>
          </div>
        )
      case 'QR_SCAN':
        return (
          <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-xs border border-amber-500/20'>
            <QrCodeIcon className='size-3.5' />
            <span>{t('رمز QR', 'QR Code')}</span>
          </div>
        )
      default:
        return (
          <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted text-foreground font-bold text-xs border'>
            <ArrowLeftRight className='size-3.5' />
            <span>{invoice.paymentMethod}</span>
          </div>
        )
    }
  }

  const refunded = Number(invoice.refundedTotal || 0)
  const canReturn = invoice.status === 'PAID' || invoice.status === 'PARTIALLY_RETURNED'

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side='right'
        dir={dir}
        className='w-full sm:max-w-xl md:max-w-2xl p-0 flex flex-col bg-background text-foreground border-s border-border overflow-hidden shadow-2xl z-50'
      >
        {/* Top Header */}
        <SheetHeader className='p-5 border-b border-border bg-card/60 backdrop-blur-md space-y-3 shrink-0'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <div className='flex items-center gap-2'>
                <div className='size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0'>
                  <FileText className='size-4' />
                </div>
                <SheetTitle className='text-lg font-mono font-black tracking-tight text-foreground flex items-center gap-2'>
                  <span>{invoice.invoiceNumber}</span>
                  <button
                    type='button'
                    onClick={handleCopyInvoiceNo}
                    title={t('نسخ رقم الفاتورة', 'Copy invoice number')}
                    className='size-7 rounded-md hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer'
                  >
                    {copiedInvoiceNo ? (
                      <Check className='size-3.5 text-emerald-500' />
                    ) : (
                      <Copy className='size-3.5' />
                    )}
                  </button>
                </SheetTitle>
              </div>
              <p className='text-xs text-muted-foreground mt-1 flex items-center gap-2'>
                <span className='inline-flex items-center gap-1'>
                  <Calendar className='size-3' />
                  {new Date(invoice.issuedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
                <span>•</span>
                <span className='inline-flex items-center gap-1 font-mono'>
                  <Clock className='size-3' />
                  {new Date(invoice.issuedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </p>
            </div>

            <div className='flex items-center gap-2'>
              {renderStatusBadge()}
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className='flex items-center gap-2 pt-1'>
            {onPrint && (
              <Button
                variant='outline'
                size='sm'
                onClick={onPrint}
                className='h-8 text-xs gap-1.5 flex-1 cursor-pointer font-bold'
              >
                <Printer className='size-3.5' />
                <span>{t('طباعة / PDF', 'Print / PDF')}</span>
              </Button>
            )}

            <Button
              variant='outline'
              size='sm'
              onClick={() => window.open(receiptUrl, '_blank')}
              className='h-8 text-xs gap-1.5 flex-1 cursor-pointer font-bold'
            >
              <ExternalLink className='size-3.5' />
              <span>{t('عرض العميل', 'Client View')}</span>
            </Button>

            {canReturn && onReturn && (
              <Button
                variant='destructive'
                size='sm'
                onClick={() => {
                  onClose()
                  onReturn(invoice)
                }}
                className='h-8 text-xs gap-1.5 cursor-pointer font-bold'
              >
                <RotateCcw className='size-3.5' />
                <span>{t('مرتجع', 'Return')}</span>
              </Button>
            )}
          </div>
        </SheetHeader>

        {/* Scrollable Body Content */}
        <div className='flex-1 overflow-y-auto p-5 space-y-5'>

          {/* ── 1. Scannable Client QR Code Card ── */}
          <div className='rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3'>
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <div className='size-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0'>
                  <QrCodeIcon className='size-4' />
                </div>
                <div>
                  <h4 className='text-xs font-black text-foreground'>
                    {t('رمز QR لعرض الفاتورة للعميل', 'Customer Scannable QR Code')}
                  </h4>
                  <p className='text-[11px] text-muted-foreground'>
                    {t('امسح بالكاميرا من الهاتف لعرض الفاتورة الحية بواجهة العميل', 'Scan with phone camera to open live receipt')}
                  </p>
                </div>
              </div>
              <Badge variant='outline' className='text-[10px] font-mono'>
                Live Link
              </Badge>
            </div>

            <div className='flex flex-col sm:flex-row items-center gap-4 bg-muted/30 p-3 rounded-xl border border-border/60'>
              {/* White QR Badge Container for high camera contrast */}
              <div className='bg-white p-2.5 rounded-xl border border-border shadow-xs shrink-0 flex items-center justify-center'>
                <div
                  className='size-32 [&>svg]:size-full'
                  dangerouslySetInnerHTML={{
                    __html: getQRCodeSvg(receiptUrl, 128, '#000000'),
                  }}
                />
              </div>

              <div className='flex-1 min-w-0 space-y-2 w-full'>
                <p className='text-[11px] text-muted-foreground leading-relaxed'>
                  {t(
                    'يتيح هذا الرمز للعميل فتح الفاتورة على هاتفه بتأثير الستارة وعرض كافة التفاصيل وتحميل الإيصال.',
                    'Allows customer to view this receipt on mobile with receipt animation, items, and tax info.'
                  )}
                </p>
                <div className='flex items-center gap-1.5 w-full'>
                  <div
                    className='flex-1 min-w-0 bg-background border border-border px-2.5 py-1 rounded-lg text-[10px] font-mono text-muted-foreground truncate select-all'
                    dir='ltr'
                  >
                    {receiptUrl}
                  </div>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    onClick={handleCopyLink}
                    className='h-7 text-xs px-2.5 gap-1 shrink-0 font-bold'
                  >
                    {copiedLink ? (
                      <Check className='size-3 text-emerald-500' />
                    ) : (
                      <Copy className='size-3' />
                    )}
                    <span>{copiedLink ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* ── 2. Payment & Reference Card ── */}
          <div className='rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3'>
            <div className='flex items-center justify-between'>
              <h4 className='text-xs font-black text-foreground flex items-center gap-1.5'>
                <CreditCard className='size-3.5 text-primary' />
                <span>{t('طريقة الدفع ومعلومات المعاملة', 'Payment & Transaction Info')}</span>
              </h4>
              {renderPaymentMethod()}
            </div>

            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1'>
              {/* Payment Method Details */}
              <div className='bg-muted/30 p-3 rounded-xl border border-border/60 space-y-1'>
                <span className='text-[10px] font-bold text-muted-foreground uppercase tracking-wider'>
                  {t('طريقة السداد', 'Payment Type')}
                </span>
                <p className='text-xs font-black text-foreground'>
                  {invoice.paymentMethod}
                </p>
              </div>

              {/* Reference Number */}
              <div className='bg-muted/30 p-3 rounded-xl border border-border/60 space-y-1'>
                <span className='text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1'>
                  <Hash className='size-3 text-primary' />
                  <span>{t('رقم مرجع العملية (Reference #)', 'Reference #')}</span>
                </span>
                {paymentReference ? (
                  <p className='text-xs font-mono font-black text-foreground select-all bg-background px-2 py-0.5 rounded border border-border/80 w-fit'>
                    {paymentReference}
                  </p>
                ) : (
                  <p className='text-xs font-semibold text-muted-foreground italic'>
                    {t('لا يوجد رقم مرجع مسجل', 'No reference provided')}
                  </p>
                )}
              </div>
            </div>

            {/* Notes if any other text */}
            {invoice.notes && invoice.notes !== `Ref: ${paymentReference}` && (
              <div className='bg-muted/20 p-2.5 rounded-lg border border-border/50 text-[11px] text-muted-foreground flex items-start gap-1.5'>
                <Info className='size-3.5 shrink-0 text-muted-foreground mt-0.5' />
                <span>{invoice.notes}</span>
              </div>
            )}
          </div>

          {/* ── 3. Customer & Store Information ── */}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
            {/* Customer Details */}
            <div className='rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2.5'>
              <h4 className='text-xs font-black text-foreground flex items-center gap-1.5'>
                <User className='size-3.5 text-primary' />
                <span>{t('بيانات العميل', 'Customer Info')}</span>
              </h4>
              <div className='space-y-1 text-xs'>
                <div className='flex justify-between py-0.5'>
                  <span className='text-muted-foreground'>{t('الاسم:', 'Name:')}</span>
                  <span className='font-bold text-foreground'>
                    {invoice.customerName || t('عميل نقدي (Walk-in)', 'Walk-in Customer')}
                  </span>
                </div>
                <div className='flex justify-between py-0.5'>
                  <span className='text-muted-foreground'>{t('الهاتف:', 'Phone:')}</span>
                  <span className='font-mono font-bold text-foreground' dir='ltr'>
                    {invoice.customerPhone || '—'}
                  </span>
                </div>
                {invoice.customerTaxNo && (
                  <div className='flex justify-between py-0.5'>
                    <span className='text-muted-foreground'>{t('الرقم الضريبي:', 'Tax ID:')}</span>
                    <span className='font-mono font-bold text-foreground'>
                      {invoice.customerTaxNo}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Branch / Store Details */}
            <div className='rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2.5'>
              <h4 className='text-xs font-black text-foreground flex items-center gap-1.5'>
                <Building2 className='size-3.5 text-primary' />
                <span>{t('بيانات الفرع والمتجر', 'Store & Branch')}</span>
              </h4>
              <div className='space-y-1 text-xs'>
                <div className='flex justify-between py-0.5'>
                  <span className='text-muted-foreground'>{t('المتجر:', 'Store:')}</span>
                  <span className='font-bold text-foreground'>
                    {template?.businessName || merchant?.name || 'Store'}
                  </span>
                </div>
                <div className='flex justify-between py-0.5'>
                  <span className='text-muted-foreground'>{t('الفرع:', 'Branch:')}</span>
                  <span className='font-bold text-foreground'>
                    {branch?.name || t('الفرع الرئيسي', 'Main Branch')}
                  </span>
                </div>
                {branch?.address && (
                  <div className='flex justify-between py-0.5'>
                    <span className='text-muted-foreground'>{t('العنوان:', 'Address:')}</span>
                    <span className='text-muted-foreground truncate max-w-[140px]'>
                      {branch.address}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── 4. Products / Items Table ── */}
          <div className='rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3'>
            <div className='flex items-center justify-between'>
              <h4 className='text-xs font-black text-foreground flex items-center gap-1.5'>
                <ShoppingBag className='size-3.5 text-primary' />
                <span>{t('عناصر ومنتجات الفاتورة', 'Invoice Line Items')}</span>
              </h4>
              <Badge variant='secondary' className='text-[10px] font-mono font-bold'>
                {(invoice.items || []).length} {t('عنصر', 'Items')}
              </Badge>
            </div>

            <div className='rounded-xl border border-border overflow-hidden'>
              <table className='w-full text-xs text-start border-collapse'>
                <thead className='bg-muted/50 border-b border-border text-muted-foreground font-semibold'>
                  <tr>
                    <th className='p-2.5 text-start'>{t('المنتج', 'Product')}</th>
                    <th className='p-2.5 text-center'>{t('الكمية', 'Qty')}</th>
                    <th className='p-2.5 text-end'>{t('السعر', 'Price')}</th>
                    <th className='p-2.5 text-end'>{t('الإجمالي', 'Total')}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border/60 bg-card'>
                  {(invoice.items || []).map((it, idx) => {
                    const retQty = Number((it as any).returnedQty || 0)
                    const invoiceMeta = parseInvoiceMeta(invoice.appliedFees)
                    const itemDisc =
                      invoiceMeta.itemDiscounts[String(idx)] ||
                      (it.productId ? invoiceMeta.itemDiscounts[it.productId] : undefined)
                    return (
                      <tr key={it.id} className='hover:bg-muted/20 transition-colors'>
                        <td className='p-2.5'>
                          <p className='font-bold text-foreground leading-snug'>{it.productName}</p>
                          {itemDisc && itemDisc.lineDiscountTotal > 0 && (
                            <p className='text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5'>
                              {t('خصم', 'Offer')}: {itemDisc.offerTitle} (
                              {itemDisc.discountType === 'PERCENTAGE'
                                ? `-${itemDisc.discountValue}%`
                                : `-${itemDisc.discountValue} EGP`}
                              )
                            </p>
                          )}
                          {it.barcode && (
                            <p className='text-[10px] text-muted-foreground font-mono mt-0.5'>
                              {it.barcode}
                            </p>
                          )}
                        </td>
                        <td className='p-2.5 text-center font-mono font-bold'>
                          <span>{it.quantity}</span>
                          {retQty > 0 && (
                            <span className='block text-[10px] text-red-500 font-bold'>
                              (-{retQty})
                            </span>
                          )}
                        </td>
                        <td className='p-2.5 text-end font-mono text-muted-foreground' dir='ltr'>
                          {itemDisc && itemDisc.originalUnitPrice > it.unitPrice && (
                            <span className='block text-[10px] line-through opacity-65'>
                              {itemDisc.originalUnitPrice.toFixed(2)}
                            </span>
                          )}
                          <span>{it.unitPrice.toFixed(2)}</span>
                        </td>
                        <td className='p-2.5 text-end font-mono font-bold text-foreground' dir='ltr'>
                          <span>{it.totalPrice.toFixed(2)}</span>
                          {itemDisc && itemDisc.lineDiscountTotal > 0 && (
                            <span className='block text-[10px] font-semibold text-emerald-600 dark:text-emerald-400'>
                              -{itemDisc.lineDiscountTotal.toFixed(2)}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── 5. Financial Summary Breakdown ── */}
          {(() => {
            const invoiceMeta = parseInvoiceMeta(invoice.appliedFees)
            return (
          <div className='rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2.5'>
            <h4 className='text-xs font-black text-foreground'>
              {t('الملخص المالي والحسابات', 'Financial Breakdown')}
            </h4>

            <div className='space-y-1.5 text-xs'>
              <div className='flex justify-between text-muted-foreground'>
                <span>
                  {invoice.discountTotal > 0
                    ? t('المجموع قبل الخصم:', 'Subtotal (before discount):')
                    : t('المجموع الفرعي (Subtotal):', 'Subtotal:')}
                </span>
                <span className='font-mono font-semibold' dir='ltr'>
                  {invoice.subtotal.toFixed(2)} EGP
                </span>
              </div>

              {invoice.discountTotal > 0 && (
                <div className='flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold'>
                  <span>{t('الخصم المطبق (Discount):', 'Discount:')}</span>
                  <span className='font-mono' dir='ltr'>
                    -{invoice.discountTotal.toFixed(2)} EGP
                  </span>
                </div>
              )}

              {invoiceMeta.fees.length > 0 ? (
                invoiceMeta.fees.map((fee) => (
                  <div key={fee.id} className='flex justify-between text-muted-foreground'>
                    <span>
                      {fee.name} ({fee.type === 'PERCENTAGE' ? `${fee.value}%` : `${fee.value} EGP`}):
                    </span>
                    <span className='font-mono font-semibold' dir='ltr'>
                      +{fee.amount.toFixed(2)} EGP
                    </span>
                  </div>
                ))
              ) : (
                <>
                  {invoice.taxTotal > 0 && (
                    <div className='flex justify-between text-muted-foreground'>
                      <span>{t('ضريبة القيمة المضافة (VAT):', 'Tax (VAT):')}</span>
                      <span className='font-mono font-semibold' dir='ltr'>
                        +{invoice.taxTotal.toFixed(2)} EGP
                      </span>
                    </div>
                  )}

                  {invoice.feesTotal > 0 && (
                    <div className='flex justify-between text-muted-foreground'>
                      <span>{t('الرسوم الإضافية (Fees):', 'Fees:')}</span>
                      <span className='font-mono font-semibold' dir='ltr'>
                        +{invoice.feesTotal.toFixed(2)} EGP
                      </span>
                    </div>
                  )}
                </>
              )}

              <div className='border-t border-border pt-2 flex justify-between items-baseline'>
                <span className='text-sm font-black text-foreground'>
                  {t('الإجمالي النهائي (Grand Total):', 'Grand Total:')}
                </span>
                <span className='text-xl font-mono font-black text-primary' dir='ltr'>
                  {invoice.grandTotal.toFixed(2)} EGP
                </span>
              </div>

              {refunded > 0 && (
                <div className='pt-1 border-t border-dashed border-border flex justify-between text-xs text-red-600 dark:text-red-400 font-bold'>
                  <span>{t('المبلغ المسترد (Refunded):', 'Total Refunded:')}</span>
                  <span className='font-mono' dir='ltr'>
                    -{refunded.toFixed(2)} EGP
                  </span>
                </div>
              )}
            </div>
          </div>
            )
          })()}
        </div>

        {/* Bottom Footer Actions */}
        <div className='p-4 border-t border-border bg-card/80 backdrop-blur-md flex items-center justify-between gap-3 shrink-0'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={onClose}
            className='h-9 text-xs px-4 cursor-pointer font-bold'
          >
            {t('إغلاق', 'Close')}
          </Button>

          <div className='flex items-center gap-2'>
            <Button
              type='button'
              size='sm'
              onClick={() => window.open(receiptUrl, '_blank')}
              className='h-9 text-xs gap-1.5 px-4 cursor-pointer font-bold bg-primary text-primary-foreground shadow-sm'
            >
              <ExternalLink className='size-3.5' />
              <span>{t('فتح الفاتورة كعميل', 'Open Client View')}</span>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
