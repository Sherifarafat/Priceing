import * as React from 'react'
import {
  Plus,
  Minus,
  RotateCcw,
  BadgePercent,
  PauseCircle,
  StickyNote,
  Check,
  X,
} from 'lucide-react'
import { useDirection } from '@/context/direction-provider'
import type { POSCartItem } from '../types'
import type { PosTotalsResult } from '../lib/pos-pricing'

interface PosCartProps {
  cartItems: POSCartItem[]
  pricing: PosTotalsResult
  onUpdateQuantity: (productId: string, delta: number) => void
  onUpdateItemNote: (productId: string, note: string) => void
  onRemoveItem?: (productId: string) => void
  onClearCart: () => void
  onHoldOrder: (label?: string) => void
  onOpenCheckout: () => void
}

export function PosCart({
  cartItems,
  pricing,
  onUpdateQuantity,
  onUpdateItemNote,
  onRemoveItem: _onRemoveItem,
  onClearCart,
  onHoldOrder,
  onOpenCheckout,
}: PosCartProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const [editingNoteId, setEditingNoteId] = React.useState<string | null>(null)
  const [noteDraft, setNoteDraft] = React.useState<string>('')
  const [showHoldPrompt, setShowHoldPrompt] = React.useState(false)
  const [holdLabel, setHoldLabel] = React.useState('')

  // Reset inline states if cart clears
  React.useEffect(() => {
    if (cartItems.length === 0) {
      setEditingNoteId(null)
      setShowHoldPrompt(false)
      setHoldLabel('')
    }
  }, [cartItems.length])

  // Dashboard-driven totals (Per-item Offers BEFORE tax, Dashboard Fees/Taxes AT THE END)
  const {
    grossSubtotal,
    discountTotal,
    netSubtotal,
    feeBreakdowns,
    grandTotal,
    itemMap,
  } = pricing
  const totalItemCount = cartItems.reduce((acc, item) => acc + item.quantity, 0)

  const handleOpenNoteEditor = (item: POSCartItem) => {
    if (editingNoteId === item.product.id) {
      setEditingNoteId(null)
      return
    }
    setEditingNoteId(item.product.id)
    setNoteDraft(item.note || '')
  }

  const handleSaveNote = (productId: string) => {
    onUpdateItemNote(productId, noteDraft.trim())
    setEditingNoteId(null)
  }

  const handleConfirmHold = (e: React.FormEvent) => {
    e.preventDefault()
    onHoldOrder(holdLabel.trim() || undefined)
    setHoldLabel('')
    setShowHoldPrompt(false)
  }

  return (
    <aside className='w-full lg:w-[390px] xl:w-[420px] h-full min-h-0 bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 rounded-[18px] p-4 sm:p-5 shadow-[0_4px_18px_rgba(16,32,16,0.024)] dark:shadow-none flex flex-col overflow-hidden shrink-0 select-none transition-colors'>
      {/* ── Cart Top Bar (Count + Hold + Clear) ── */}
      <div className='shrink-0 pb-3 border-b border-[#e8ece8] dark:border-neutral-800 space-y-2.5'>
        <div className='flex items-center justify-between gap-2'>
          <span className='bg-[#f2f5f2] dark:bg-neutral-800 text-[#101410] dark:text-neutral-200 rounded-full px-3 py-1 text-xs font-black tracking-wide'>
            {isAr ? `${totalItemCount} عناصر` : `${totalItemCount} ${totalItemCount === 1 ? 'item' : 'items'}`}
          </span>

          {cartItems.length > 0 && (
            <div className='flex items-center gap-1.5'>
              <button
                type='button'
                onClick={() => setShowHoldPrompt((v) => !v)}
                className={`h-7 px-2.5 rounded-lg flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  showHoldPrompt
                    ? 'bg-[#101410] text-white dark:bg-white dark:text-black'
                    : 'bg-[#f2f5f2] dark:bg-[#282A2C] hover:bg-[#e8ece8] dark:hover:bg-[#323538] text-[#101410] dark:text-neutral-200'
                }`}
                title={isAr ? 'تعليق الفاتورة الحالية مؤقتاً' : 'Hold current order'}
              >
                <PauseCircle className='size-3.5' />
                <span>{isAr ? 'تعليق' : 'Hold'}</span>
              </button>

              <button
                type='button'
                onClick={onClearCart}
                className='h-7 px-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-[#7a827b] dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer'
                title={isAr ? 'مسح الكل' : 'Clear all'}
              >
                <RotateCcw className='size-3.5' />
                <span>{isAr ? 'مسح' : 'Clear'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Inline Hold Order Label Prompt */}
        {showHoldPrompt && cartItems.length > 0 && (
          <form
            onSubmit={handleConfirmHold}
            className='flex items-center gap-1.5 p-2 rounded-xl bg-[#f7f9f7] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800'
          >
            <input
              type='text'
              value={holdLabel}
              onChange={(e) => setHoldLabel(e.target.value)}
              placeholder={
                isAr ? 'اسم العميل أو ملاحظة التعليق (اختياري)...' : 'Customer name or note (optional)...'
              }
              autoFocus
              className='flex-1 min-w-0 h-8 px-2.5 text-xs rounded-lg bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white outline-none focus:border-[#101410] dark:focus:border-neutral-400'
            />
            <button
              type='submit'
              className='h-8 px-3 rounded-lg bg-[#101410] dark:bg-white text-white dark:text-black font-black text-[11px] cursor-pointer shrink-0'
            >
              {isAr ? 'تأكيد' : 'Save'}
            </button>
            <button
              type='button'
              onClick={() => setShowHoldPrompt(false)}
              className='size-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#7a827b] dark:text-neutral-400 flex items-center justify-center cursor-pointer shrink-0'
            >
              <X className='size-3.5' />
            </button>
          </form>
        )}
      </div>

      {/* ── Cart Items List (Full Flex Scrollable) ── */}
      <div className='flex-1 min-h-0 my-3 overflow-y-auto space-y-1 pe-1'>
        {cartItems.length === 0 ? (
          <div className='h-full min-h-[160px] flex items-center justify-center text-[#7a827b] dark:text-neutral-400 text-[13px] text-center py-10 px-3 bg-[#fafbfa] dark:bg-[#242628] rounded-xl border border-dashed border-[#e8ece8] dark:border-neutral-800 leading-relaxed'>
            <span>
              {isAr ? (
                <>
                  السلة فارغة حالياً.<br />
                  اختر منتجاً أو امسح الباركود للبدء.
                </>
              ) : (
                <>
                  Cart is currently empty.<br />
                  Select a product or scan a barcode to start.
                </>
              )}
            </span>
          </div>
        ) : (
          cartItems.map((item) => {
            const isService = item.product.id.startsWith('svc-')
            const maxStock = isService ? Infinity : Math.max(0, item.product.stocks ?? 0)
            const isAtMaxStock = !isService && item.quantity >= maxStock
            const isEditingThisNote = editingNoteId === item.product.id
            const priced = itemMap[item.product.id]
            const activeOffer = priced?.activeOffer || null
            const hasDiscount = Boolean(activeOffer && priced && priced.lineDiscountTotal > 0)
            const originalUnit = priced?.originalUnitPrice ?? item.unitPrice
            const discountedUnit = priced?.discountedUnitPrice ?? item.unitPrice
            const originalLine = priced?.originalLineTotal ?? item.total
            const netLine = priced?.netLineTotal ?? item.total
            const savedLine = priced?.lineDiscountTotal ?? 0

            return (
              <div
                key={item.product.id}
                className='py-2.5 border-b border-[#f0f2f0] dark:border-neutral-800/80 space-y-2'
              >
                <div className='grid grid-cols-[1fr_auto] gap-2 items-center'>
                  {/* Product Info + Note Trigger */}
                  <div className='min-w-0 pe-1'>
                    <div className='flex items-center gap-1.5 min-w-0'>
                      <span className='text-[13px] font-extrabold text-[#101410] dark:text-neutral-100 truncate'>
                        {item.product.name}
                      </span>
                      <button
                        type='button'
                        onClick={() => handleOpenNoteEditor(item)}
                        className={`size-5 rounded-md flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          item.note || isEditingThisNote
                            ? 'bg-[#101410] dark:bg-white/15 text-white dark:text-white'
                            : 'text-[#929a92] dark:text-neutral-500 hover:text-[#101410] dark:hover:text-neutral-200 hover:bg-[#f2f5f2] dark:hover:bg-[#282A2C]'
                        }`}
                        title={
                          item.note
                            ? isAr
                              ? 'تعديل ملاحظة المنتج'
                              : 'Edit item note'
                            : isAr
                              ? 'إضافة ملاحظة على المنتج'
                              : 'Add note to item'
                        }
                      >
                        <StickyNote className='size-3' />
                      </button>
                    </div>

                    <div className='text-xs text-[#7a827b] dark:text-neutral-400 font-mono mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5'>
                      {hasDiscount ? (
                        <span className='inline-flex items-baseline gap-1.5' dir='ltr'>
                          <span className='line-through text-[11px] text-[#9aa29b] dark:text-neutral-500'>
                            E£ {originalUnit.toFixed(2)}
                          </span>
                          <span className='font-bold text-[#059624] dark:text-[#3EEA85]'>
                            E£ {discountedUnit.toFixed(2)}
                          </span>
                        </span>
                      ) : (
                        <span>
                          E£ {discountedUnit.toFixed(2)} {isAr ? 'للقطعة' : 'each'}
                        </span>
                      )}
                      {!isService && isAtMaxStock && (
                        <span className='text-[10px] font-sans font-bold text-amber-600 dark:text-amber-400'>
                          {isAr ? `(الحد الأقصى ${maxStock})` : `(Max ${maxStock})`}
                        </span>
                      )}
                    </div>

                    {hasDiscount && activeOffer && (
                      <div className='mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00d632]/12 text-[#059624] dark:text-[#3EEA85] text-[10px] font-bold max-w-full'>
                        <BadgePercent className='size-3 shrink-0' />
                        <span className='truncate'>
                          {activeOffer.title} (
                          {activeOffer.discountType === 'PERCENTAGE'
                            ? `-${activeOffer.discountValue}%`
                            : `-E£ ${activeOffer.discountValue}`}
                          )
                        </span>
                      </div>
                    )}

                    {item.note && !isEditingThisNote && (
                      <button
                        type='button'
                        onClick={() => handleOpenNoteEditor(item)}
                        className='mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f4f7f4] dark:bg-[#282A2C] text-[10.5px] font-semibold text-[#59635a] dark:text-neutral-300 max-w-full truncate cursor-pointer hover:bg-[#e8ece8] dark:hover:bg-[#323538]'
                      >
                        <StickyNote className='size-2.5 shrink-0' />
                        <span className='truncate'>{item.note}</span>
                      </button>
                    )}
                  </div>

                  {/* Controls & Total */}
                  <div className='flex items-center gap-3'>
                    <div className='flex items-center gap-1.5 bg-[#f0f3f0] dark:bg-[#282A2C] p-1 rounded-lg'>
                      <button
                        type='button'
                        onClick={() => onUpdateQuantity(item.product.id, -1)}
                        className='size-[24px] rounded-[6px] bg-white dark:bg-[#2a302b] hover:bg-slate-200 dark:hover:bg-[#353d36] text-[#101410] dark:text-neutral-100 font-black text-xs flex items-center justify-center active:scale-90 transition-all cursor-pointer'
                      >
                        <Minus className='size-3' />
                      </button>

                      <span className='min-w-[16px] text-center text-xs font-black text-[#101410] dark:text-neutral-100 font-mono'>
                        {item.quantity}
                      </span>

                      <button
                        type='button'
                        disabled={isAtMaxStock}
                        onClick={() => onUpdateQuantity(item.product.id, 1)}
                        className='size-[24px] rounded-[6px] bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-xs flex items-center justify-center active:scale-90 transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed'
                      >
                        <Plus className='size-3' />
                      </button>
                    </div>

                    <div className='min-w-[70px] text-end flex flex-col items-end' dir='ltr'>
                      {hasDiscount && (
                        <span className='font-mono text-[10px] line-through text-[#9aa29b] dark:text-neutral-500 leading-tight'>
                          E£ {originalLine.toFixed(2)}
                        </span>
                      )}
                      <strong className='font-mono font-black text-xs text-[#111] dark:text-white leading-tight'>
                        E£ {netLine.toFixed(2)}
                      </strong>
                      {hasDiscount && (
                        <span className='font-mono text-[9.5px] font-bold text-[#059624] dark:text-[#3EEA85] leading-tight'>
                          -E£ {savedLine.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Item Note Editor */}
                {isEditingThisNote && (
                  <div className='flex items-center gap-1.5 bg-[#f7f9f7] dark:bg-[#242628] p-1.5 rounded-lg border border-[#e8ece8] dark:border-neutral-800'>
                    <input
                      type='text'
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleSaveNote(item.product.id)
                        } else if (e.key === 'Escape') {
                          setEditingNoteId(null)
                        }
                      }}
                      placeholder={
                        isAr
                          ? 'ملاحظة على المنتج (مثال: مقاس L / تغليف هدية)...'
                          : 'Item note (e.g. Size L / Gift wrap)...'
                      }
                      autoFocus
                      className='flex-1 min-w-0 h-7 px-2 text-[11px] rounded-md bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white outline-none focus:border-[#101410] dark:focus:border-neutral-400'
                    />
                    <button
                      type='button'
                      onClick={() => handleSaveNote(item.product.id)}
                      className='size-7 rounded-md bg-[#101410] dark:bg-white text-white dark:text-black flex items-center justify-center cursor-pointer shrink-0'
                      title={isAr ? 'حفظ الملاحظة' : 'Save note'}
                    >
                      <Check className='size-3.5' />
                    </button>
                    <button
                      type='button'
                      onClick={() => setEditingNoteId(null)}
                      className='size-7 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-[#7a827b] dark:text-neutral-400 flex items-center justify-center cursor-pointer shrink-0'
                    >
                      <X className='size-3.5' />
                    </button>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* ── Summary & Checkout Button (Pinned Bottom) ── */}
      <div className='shrink-0 pt-3 border-t border-[#e8ece8] dark:border-neutral-800 space-y-2'>
        <div className='flex justify-between items-center text-xs text-[#687168] dark:text-neutral-400'>
          <span>
            {discountTotal > 0
              ? isAr
                ? 'المجموع قبل الخصم:'
                : 'Subtotal (before discount):'
              : isAr
                ? 'المجموع الفرعي:'
                : 'Subtotal:'}
          </span>
          <strong className='font-mono text-[#101410] dark:text-neutral-100 font-bold' dir='ltr'>
            E£ {grossSubtotal.toFixed(2)}
          </strong>
        </div>

        {/* Dashboard Offers Discount (Per-Item Total — Applied BEFORE Tax) */}
        {discountTotal > 0 && (
          <div className='flex justify-between items-center text-xs text-[#059624] dark:text-[#3EEA85] font-bold'>
            <span className='flex items-center gap-1'>
              <BadgePercent className='size-3.5' />
              <span>{isAr ? 'خصومات العروض:' : 'Offers Discount:'}</span>
            </span>
            <span className='font-mono font-extrabold' dir='ltr'>
              - E£ {discountTotal.toFixed(2)}
            </span>
          </div>
        )}

        {/* Net Subtotal before Tax/Fees (shown clearly when both discount & fees exist) */}
        {discountTotal > 0 && feeBreakdowns.length > 0 && (
          <div className='flex justify-between items-center text-xs text-[#687168] dark:text-neutral-400 pt-0.5'>
            <span>{isAr ? 'الصافي قبل الضريبة:' : 'Net before Tax/Fees:'}</span>
            <strong className='font-mono text-[#101410] dark:text-neutral-100 font-bold' dir='ltr'>
              E£ {netSubtotal.toFixed(2)}
            </strong>
          </div>
        )}

        {/* Active Dashboard Fees & Taxes (Applied AT THE END on Net Total) */}
        {feeBreakdowns.map((fee) => (
          <div
            key={fee.id}
            className='flex justify-between items-center text-xs text-[#687168] dark:text-neutral-400'
          >
            <span>
              {fee.name} ({fee.type === 'PERCENTAGE' ? `${fee.value}%` : `E£ ${fee.value}`}):
            </span>
            <strong className='font-mono text-[#101410] dark:text-neutral-100 font-bold' dir='ltr'>
              E£ {fee.amount.toFixed(2)}
            </strong>
          </div>
        ))}

        {/* Total Row */}
        <div className='flex justify-between items-center text-lg font-black text-[#101410] dark:text-white pt-2 border-t border-[#f0f2f0] dark:border-neutral-800/80'>
          <span>{isAr ? 'الإجمالي النهائي:' : 'Grand Total:'}</span>
          <span className='font-mono text-xl text-[#101410] dark:text-white' dir='ltr'>
            E£ {grandTotal.toFixed(2)}
          </span>
        </div>

        {/* Checkout Button */}
        <button
          type='button'
          disabled={cartItems.length === 0}
          onClick={onOpenCheckout}
          className='w-full bg-[#00d632] hover:brightness-95 text-[#061006] p-4 rounded-[11px] font-black text-base mt-2 shadow-sm active:scale-[0.99] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center'
        >
          <span>{isAr ? 'إتمام الطلب' : 'Complete Order'}</span>
        </button>
      </div>
    </aside>
  )
}
