import * as React from 'react'
import { BrandLoader } from '@/components/brand-loader'
import {
  FileSearch,
  Search,
  Printer,
  Gift,
  Receipt,
  X,
  RefreshCw,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { CustomizedInvoiceView } from '@/features/invoices/components/customized-invoice-view'
import { useDirection } from '@/context/direction-provider'
import { api } from '@/lib/api-client'
import type { Branch, Invoice, InvoiceTemplate, Merchant, User } from '@/types/saas'

interface PosInvoiceSearchModalProps {
  isOpen: boolean
  onClose: () => void
  merchant: Merchant
  branch: Branch | null
  cashier: User
  template?: InvoiceTemplate | null
}

export function PosInvoiceSearchModal({
  isOpen,
  onClose,
  merchant,
  branch,
  cashier,
  template,
}: PosInvoiceSearchModalProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'

  const [invoices, setInvoices] = React.useState<Invoice[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState<
    'ALL' | 'PAID' | 'PARTIALLY_RETURNED' | 'REFUNDED'
  >('ALL')
  const [selectedInvoice, setSelectedInvoice] = React.useState<Invoice | null>(null)
  const [isGiftPreview, setIsGiftPreview] = React.useState(false)

  const loadInvoices = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const list = await api.invoices.list({ merchantId: merchant.id })
      const arr = Array.isArray(list) ? list : []
      setInvoices(arr)
      setSelectedInvoice((prev) => {
        if (prev) {
          const found = arr.find((i) => i.id === prev.id)
          if (found) return found
        }
        return arr[0] || null
      })
    } catch {
      // ignore transient errors
    } finally {
      setIsLoading(false)
    }
  }, [merchant.id])

  React.useEffect(() => {
    if (isOpen) {
      setQuery('')
      setStatusFilter('ALL')
      setIsGiftPreview(false)
      loadInvoices()
    }
  }, [isOpen, loadInvoices])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false
      if (!q) return true
      const matchNum = (inv.invoiceNumber || '').toLowerCase().includes(q)
      const matchCust = (inv.customerName || '').toLowerCase().includes(q)
      const matchPhone = (inv.customerPhone || '').toLowerCase().includes(q)
      const matchNotes = (inv.notes || '').toLowerCase().includes(q)
      const matchMethod = (inv.paymentMethod || '').toLowerCase().includes(q)
      const matchItem = (inv.items || []).some(
        (it) =>
          (it.productName || '').toLowerCase().includes(q) ||
          (it.barcode || '').toLowerCase().includes(q)
      )
      return matchNum || matchCust || matchPhone || matchNotes || matchMethod || matchItem
    })
  }, [invoices, query, statusFilter])

  const statusBadge = (status: string) => {
    if (status === 'REFUNDED') {
      return (
        <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400'>
          {isAr ? 'مرتجع كامل' : 'Refunded'}
        </span>
      )
    }
    if (status === 'PARTIALLY_RETURNED') {
      return (
        <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400'>
          {isAr ? 'مرتجع جزئي' : 'Partial Return'}
        </span>
      )
    }
    return (
      <span className='text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f2f5f2] dark:bg-neutral-800 text-[#101410] dark:text-neutral-200'>
        {isAr ? 'مدفوعة' : 'Paid'}
      </span>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={dir}
        className='sm:max-w-[860px] max-h-[88vh] flex flex-col p-4 sm:p-5 rounded-[22px] bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-neutral-100 overflow-hidden'
      >
        <DialogHeader className='text-start shrink-0 pb-3 border-b border-[#e8ece8] dark:border-neutral-800'>
          <DialogTitle className='text-base font-black flex items-center justify-between gap-2 text-[#101410] dark:text-white'>
            <div className='flex items-center gap-2'>
              <FileSearch className='size-5 text-[#101410] dark:text-white' />
              <span>{isAr ? 'البحث عن فاتورة' : 'Invoice Lookup'}</span>
              <span className='text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-[#f2f5f2] dark:bg-[#282A2C] text-[#59635a] dark:text-neutral-300'>
                {filtered.length}
              </span>
            </div>
            <button
              type='button'
              onClick={loadInvoices}
              disabled={isLoading}
              className='h-8 px-2.5 rounded-lg bg-[#f2f5f2] dark:bg-[#282A2C] hover:bg-[#e8ece8] dark:hover:bg-[#323538] text-xs font-bold flex items-center gap-1.5 cursor-pointer me-6'
            >
              <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span className='hidden sm:inline'>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </DialogTitle>
        </DialogHeader>

        {/* Search & Status Filters */}
        <div className='flex flex-col sm:flex-row items-center gap-2.5 py-2.5 shrink-0'>
          <div className='relative flex-1 w-full'>
            <Search className='size-4 text-[#7a827b] dark:text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none' />
            <input
              type='text'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث برقم الفاتورة، اسم المنتج، رقم المرجع، أو العميل...'
                  : 'Search by invoice #, product, ref #, or customer...'
              }
              autoFocus
              className='w-full h-10 ps-9 pe-8 text-xs font-semibold rounded-[11px] bg-[#f7f9f7] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white outline-none focus:border-[#101410] dark:focus:border-neutral-400'
            />
            {query && (
              <button
                type='button'
                onClick={() => setQuery('')}
                className='absolute end-2.5 top-1/2 -translate-y-1/2 text-[#7a827b] hover:text-[#101410] dark:hover:text-white cursor-pointer'
              >
                <X className='size-3.5' />
              </button>
            )}
          </div>

          <div className='flex items-center gap-1.5 shrink-0 w-full sm:w-auto overflow-x-auto'>
            {(
              [
                ['ALL', isAr ? 'الكل' : 'All'],
                ['PAID', isAr ? 'مدفوعة' : 'Paid'],
                ['PARTIALLY_RETURNED', isAr ? 'مرتجع جزئي' : 'Partial'],
                ['REFUNDED', isAr ? 'مرتجع' : 'Refunded'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type='button'
                onClick={() => setStatusFilter(val)}
                className={`h-9 px-3 rounded-[9px] text-[11px] font-extrabold transition-all shrink-0 cursor-pointer ${
                  statusFilter === val
                    ? 'bg-[#101410] text-white dark:bg-white dark:text-black'
                    : 'bg-[#f2f5f2] dark:bg-[#282A2C] text-[#59635a] dark:text-neutral-300 hover:bg-[#e8ece8] dark:hover:bg-[#323538]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Body: Matching List + Receipt Preview */}
        <div className='flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_340px] gap-3.5 overflow-hidden'>
          {/* Left: Invoices List */}
          <div className='overflow-y-auto space-y-2 pe-1'>
            {isLoading && invoices.length === 0 ? (
              <div className='py-16 flex flex-col items-center justify-center text-[#7a827b] dark:text-neutral-400 gap-2'>
                <BrandLoader className='size-10' ring />
                <span className='text-xs font-bold'>{isAr ? 'جاري تحميل الفواتير...' : 'Loading invoices...'}</span>
              </div>
            ) : filtered.length === 0 ? (
              <div className='py-14 text-center rounded-[14px] bg-[#fafbfa] dark:bg-[#242628] border border-dashed border-[#e8ece8] dark:border-neutral-800 text-[#7a827b] dark:text-neutral-400'>
                <Receipt className='size-9 mx-auto mb-2 opacity-35' />
                <p className='text-sm font-bold text-[#101410] dark:text-neutral-100'>
                  {isAr ? 'لا توجد فواتير مطابقة للبحث' : 'No matching invoices found'}
                </p>
              </div>
            ) : (
              filtered.map((inv) => {
                const isSelected = selectedInvoice?.id === inv.id
                const dateLabel = new Date(inv.issuedAt || inv.createdAt).toLocaleString(
                  isAr ? 'ar-EG' : 'en-US',
                  { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                )
                return (
                  <button
                    key={inv.id}
                    type='button'
                    onClick={() => setSelectedInvoice(inv)}
                    className={`w-full text-start p-3 rounded-[13px] border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#101410] dark:border-white bg-[#f2f5f2] dark:bg-white/10 shadow-2xs'
                        : 'border-[#e8ece8] dark:border-neutral-800 bg-[#fafbfa] dark:bg-[#242628] hover:border-[#101410]/40 dark:hover:border-neutral-600'
                    }`}
                  >
                    <div className='flex items-center justify-between gap-2'>
                      <span className='font-mono font-black text-xs text-[#101410] dark:text-white'>
                        #{inv.invoiceNumber}
                      </span>
                      {statusBadge(inv.status)}
                    </div>
                    <div className='flex items-center justify-between gap-2 mt-1.5 text-[11px] text-[#7a827b] dark:text-neutral-400'>
                      <span className='truncate'>
                        {inv.customerName || (isAr ? 'عميل نقدي' : 'Walk-in')} • {inv.paymentMethod}
                      </span>
                      <strong
                        dir='ltr'
                        className='font-mono font-black text-xs text-[#101410] dark:text-white shrink-0'
                      >
                        E£ {Number(inv.grandTotal || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className='flex items-center justify-between gap-2 mt-1 text-[10px] text-[#929a92] dark:text-neutral-500'>
                      <span>{dateLabel}</span>
                      <span>
                        {isAr ? `${(inv.items || []).length} صنف` : `${(inv.items || []).length} items`}
                      </span>
                    </div>
                    {inv.notes && (
                      <div
                        dir='ltr'
                        className='mt-1.5 text-[10px] font-mono text-[#59635a] dark:text-neutral-300 bg-white/80 dark:bg-[#1E1F20] px-2 py-0.5 rounded truncate'
                      >
                        {inv.notes}
                      </div>
                    )}
                  </button>
                )
              })
            )}
          </div>

          {/* Right: Receipt Preview & Reprint Actions */}
          <div className='flex flex-col min-h-0 gap-2.5'>
            {selectedInvoice ? (
              <>
                <div className='flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 shrink-0'>
                  <label
                    htmlFor='search-gift-toggle'
                    className='flex items-center gap-1.5 text-xs font-bold cursor-pointer'
                  >
                    <Gift className='size-3.5 text-[#101410] dark:text-white' />
                    <span>{isAr ? 'معاينة كإيصال هدية' : 'Gift Receipt Mode'}</span>
                  </label>
                  <Switch
                    id='search-gift-toggle'
                    checked={isGiftPreview}
                    onCheckedChange={setIsGiftPreview}
                  />
                </div>

                <div
                  id='pos-thermal-receipt'
                  className='flex-1 min-h-0 overflow-y-auto rounded-[14px] border border-[#e8ece8] dark:border-neutral-800 bg-[#f3f5f3] dark:bg-[#131314] p-2.5 flex justify-center items-start'
                >
                  <CustomizedInvoiceView
                    invoice={selectedInvoice}
                    template={template}
                    merchant={merchant}
                    branch={branch}
                    cashierName={cashier.name}
                    isGiftReceipt={isGiftPreview}
                    className='shadow-sm !max-w-[310px]'
                  />
                </div>

                <button
                  type='button'
                  onClick={() => window.print()}
                  className='h-10 rounded-[11px] bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-all'
                >
                  <Printer className='size-4' />
                  <span>
                    {isGiftPreview
                      ? isAr
                        ? 'طباعة إيصال هدية'
                        : 'Print Gift Receipt'
                      : isAr
                        ? 'إعادة طباعة الفاتورة'
                        : 'Reprint Invoice'}
                  </span>
                </button>
              </>
            ) : (
              <div className='flex-1 rounded-[14px] border border-dashed border-[#e8ece8] dark:border-neutral-800 bg-[#fafbfa] dark:bg-[#242628] flex items-center justify-center text-xs text-[#7a827b] dark:text-neutral-400 p-4 text-center'>
                {isAr ? 'اختر فاتورة من القائمة لمعاينتها أو إعادة طباعتها' : 'Select an invoice to preview or reprint'}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
