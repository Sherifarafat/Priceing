import * as React from 'react'
import { PauseCircle, Play, Trash2, Clock, ShoppingBag, StickyNote } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useDirection } from '@/context/direction-provider'
import type { HeldOrder } from '../types'

interface PosHeldOrdersModalProps {
  isOpen: boolean
  onClose: () => void
  heldOrders: HeldOrder[]
  onResumeOrder: (order: HeldOrder) => void
  onDeleteOrder: (orderId: string) => void
}

export function PosHeldOrdersModal({
  isOpen,
  onClose,
  heldOrders,
  onResumeOrder,
  onDeleteOrder,
}: PosHeldOrdersModalProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return ''
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={dir}
        className='sm:max-w-2xl max-h-[88vh] flex flex-col p-6 rounded-[22px] bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-neutral-100 overflow-hidden'
      >
        <DialogHeader className='text-start shrink-0 pb-3 border-b border-[#e8ece8] dark:border-neutral-800'>
          <DialogTitle className='text-lg font-black flex items-center gap-2 text-[#101410] dark:text-white'>
            <PauseCircle className='size-5 text-[#101410] dark:text-white' />
            <span>{isAr ? 'الفواتير المعلقة (Hold Orders)' : 'Held Orders'}</span>
            <span className='ms-auto text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#f2f5f2] dark:bg-[#282A2C] text-[#59635a] dark:text-neutral-300 me-6'>
              {heldOrders.length}
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className='flex-1 min-h-0 overflow-y-auto space-y-2.5 py-2 pe-1'>
          {heldOrders.length === 0 ? (
            <div className='text-center py-14 px-4 rounded-[16px] bg-[#fafbfa] dark:bg-[#242628] border border-dashed border-[#e8ece8] dark:border-neutral-800 text-[#7a827b] dark:text-neutral-400'>
              <ShoppingBag className='size-10 mx-auto mb-2.5 opacity-40' />
              <p className='text-sm font-bold text-[#101410] dark:text-neutral-100'>
                {isAr ? 'لا توجد فواتير معلقة حالياً' : 'No held orders right now'}
              </p>
              <p className='text-xs mt-1'>
                {isAr
                  ? 'يمكنك تعليق أي سلة نشطة من زر "تعليق" أعلى السلة والعودة لها لاحقاً.'
                  : 'Click "Hold" at the top of the cart to park an order and resume it anytime.'}
              </p>
            </div>
          ) : (
            heldOrders.map((order) => {
              const totalItems = order.items.reduce((acc, i) => acc + i.quantity, 0)
              return (
                <div
                  key={order.id}
                  className='p-4 rounded-[14px] bg-[#fafbfa] dark:bg-[#242628] border border-[#e8ece8] dark:border-neutral-800 space-y-3 transition-colors hover:border-[#101410]/40 dark:hover:border-neutral-600'
                >
                  <div className='flex items-start justify-between gap-2'>
                    <div className='min-w-0'>
                      <p className='text-sm font-black text-[#101410] dark:text-white truncate'>
                        {order.label}
                      </p>
                      <div className='flex items-center gap-2 text-[11px] text-[#7a827b] dark:text-neutral-400 mt-0.5'>
                        <span className='inline-flex items-center gap-1'>
                          <Clock className='size-3' />
                          {formatTime(order.createdAt)}
                        </span>
                        <span>•</span>
                        <span>{order.cashierName}</span>
                        <span>•</span>
                        <span className='font-mono font-bold'>
                          {isAr ? `${totalItems} قطعة` : `${totalItems} items`}
                        </span>
                      </div>
                    </div>

                    <span
                      dir='ltr'
                      className='font-mono font-black text-sm px-2.5 py-1 rounded-lg bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-white shrink-0'
                    >
                      E£ {order.total.toFixed(2)}
                    </span>
                  </div>

                  {/* Preview of items & notes */}
                  <div className='space-y-1 bg-white dark:bg-[#1E1F20] rounded-[10px] p-2.5 border border-[#edf1ed] dark:border-neutral-800/80'>
                    {order.items.slice(0, 4).map((item) => (
                      <div
                        key={item.product.id}
                        className='flex items-center justify-between gap-2 text-[11px]'
                      >
                        <div className='min-w-0 flex items-center gap-1.5'>
                          <span className='font-mono font-black text-[#101410] dark:text-neutral-300 shrink-0'>
                            {item.quantity}×
                          </span>
                          <span className='font-semibold text-[#101410] dark:text-neutral-200 truncate'>
                            {item.product.name}
                          </span>
                          {item.note && (
                            <span className='inline-flex items-center gap-0.5 text-[10px] text-[#7a827b] dark:text-neutral-400 italic truncate'>
                              <StickyNote className='size-2.5 shrink-0' />
                              {item.note}
                            </span>
                          )}
                        </div>
                        <span
                          dir='ltr'
                          className='font-mono font-bold text-[#59635a] dark:text-neutral-400 shrink-0'
                        >
                          E£ {item.total.toFixed(2)}
                        </span>
                      </div>
                    ))}
                    {order.items.length > 4 && (
                      <p className='text-[10px] font-bold text-[#7a827b] dark:text-neutral-400 pt-0.5'>
                        {isAr
                          ? `+ ${order.items.length - 4} أصناف أخرى`
                          : `+ ${order.items.length - 4} more items`}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className='flex items-center gap-2 pt-0.5'>
                    <button
                      type='button'
                      onClick={() => {
                        onResumeOrder(order)
                        onClose()
                      }}
                      className='flex-1 h-10 rounded-[10px] bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all'
                    >
                      <Play className='size-3.5 fill-current' />
                      <span>{isAr ? 'استرجاع للسلة' : 'Resume Order'}</span>
                    </button>
                    <button
                      type='button'
                      onClick={() => onDeleteOrder(order.id)}
                      className='h-9 px-3 rounded-[10px] border border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#1E1F20] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#7a827b] hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 flex items-center justify-center cursor-pointer transition-colors'
                      title={isAr ? 'حذف الفاتورة المعلقة' : 'Delete held order'}
                    >
                      <Trash2 className='size-4' />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
