import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Receipt,
  PauseCircle,
  Trash2,
  RotateCw,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useDirection } from '@/context/direction-provider'
import { useOfflineSyncStore } from '@/lib/pos-offline-sync'

interface PosOfflineQueueModalProps {
  isOpen: boolean
  onClose: () => void
}

export function PosOfflineQueueModal({ isOpen, onClose }: PosOfflineQueueModalProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const {
    isOnline,
    isSyncing,
    pendingOps,
    lastSyncedAt,
    syncNow,
    retryOp,
    discardOp,
  } = useOfflineSyncStore()

  const formatTime = (iso?: string | null) => {
    if (!iso) return '—'
    try {
      return new Date(iso).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    } catch {
      return iso
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={dir}
        className='sm:max-w-xl max-h-[85vh] flex flex-col p-6 rounded-[22px] bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 text-[#101410] dark:text-neutral-100 overflow-hidden'
      >
        <DialogHeader className='text-start shrink-0 pb-3 border-b border-[#e8ece8] dark:border-neutral-800'>
          <DialogTitle className='text-lg font-black flex items-center gap-2.5'>
            {isOnline ? (
              <Wifi className='size-5 text-emerald-500' />
            ) : (
              <WifiOff className='size-5 text-amber-500' />
            )}
            <span>
              {isAr ? 'حالة الاتصال ومزامنة الأوفلاين' : 'Connection & Offline Sync'}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Connection Banner */}
        <div
          className={`mt-3 p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
            isOnline
              ? 'bg-[#f7f9f7] dark:bg-[#242628] border-[#e8ece8] dark:border-neutral-800'
              : 'bg-amber-500/10 border-amber-500/30'
          }`}
        >
          <div className='min-w-0'>
            <p className='text-xs font-black text-[#101410] dark:text-white flex items-center gap-2'>
              <span
                className={`size-2 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {isOnline
                ? isAr
                  ? 'متصل بقاعدة البيانات (Supabase)'
                  : 'Connected to Cloud Server'
                : isAr
                  ? 'وضع الأوفلاين مفعّل — يمكنك البيع بشكل طبيعي'
                  : 'Offline Mode Active — Sales continue normally'}
            </p>
            <p className='text-[11px] text-[#7a827b] dark:text-neutral-400 mt-0.5'>
              {isOnline
                ? isAr
                  ? `آخر مزامنة: ${formatTime(lastSyncedAt)}`
                  : `Last synced: ${formatTime(lastSyncedAt)}`
                : isAr
                  ? 'كل الفواتير والطلبات تُحفظ بأمان في IndexedDB وتُرفع تلقائياً فور عودة الإنترنت.'
                  : 'All invoices & held orders are saved safely in IndexedDB and sync automatically once online.'}
            </p>
          </div>

          <button
            type='button'
            disabled={isSyncing}
            onClick={() => syncNow({ silent: false })}
            className='h-9 px-3.5 rounded-xl bg-[#101410] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-black font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 transition-all'
          >
            <RefreshCw className={`size-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? isAr
                  ? 'جاري المزامنة...'
                  : 'Syncing...'
                : isAr
                  ? 'مزامنة الآن'
                  : 'Sync Now'}
            </span>
          </button>
        </div>

        {/* Queue List */}
        <div className='flex-1 overflow-y-auto mt-4 space-y-2.5 pe-1 min-h-[160px]'>
          {pendingOps.length === 0 ? (
            <div className='h-44 flex flex-col items-center justify-center text-center text-[#7a827b] dark:text-neutral-400 space-y-2'>
              <CheckCircle2 className='size-10 text-emerald-500/80' />
              <p className='text-sm font-black text-[#101410] dark:text-white'>
                {isAr ? 'كل البيانات متزامنة بالكامل ✓' : 'All data is fully synced ✓'}
              </p>
              <p className='text-xs'>
                {isAr
                  ? 'لا توجد فواتير أو عمليات معلّقة في قائمة الانتظار.'
                  : 'There are no pending offline invoices or actions in the queue.'}
              </p>
            </div>
          ) : (
            pendingOps.map((op) => {
              const isInvoice = op.type === 'CREATE_INVOICE'
              const isFailed = op.status === 'FAILED'
              const isOpSyncing = op.status === 'SYNCING'

              return (
                <div
                  key={op.clientOpId}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    isFailed
                      ? 'bg-rose-500/5 border-rose-500/30'
                      : 'bg-[#fafbfa] dark:bg-[#242628] border-[#e8ece8] dark:border-neutral-800'
                  }`}
                >
                  <div className='flex items-center gap-3 min-w-0 flex-1'>
                    <div
                      className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isFailed
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-[#f2f5f2] dark:bg-[#282A2C] text-[#101410] dark:text-white'
                      }`}
                    >
                      {isInvoice ? (
                        <Receipt className='size-4' />
                      ) : (
                        <PauseCircle className='size-4' />
                      )}
                    </div>

                    <div className='min-w-0 flex-1'>
                      <div className='flex items-center gap-2 flex-wrap'>
                        <span className='font-mono font-black text-xs text-[#101410] dark:text-white truncate'>
                          {isInvoice
                            ? op.offlineInvoiceNumber || 'Offline Invoice'
                            : op.type === 'CREATE_HELD_ORDER'
                              ? op.label || (isAr ? 'طلب معلق' : 'Held Order')
                              : isAr
                                ? 'حذف طلب معلق'
                                : 'Delete Held Order'}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isFailed
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : isOpSyncing
                                ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isFailed
                            ? isAr
                              ? 'فشلت المزامنة'
                              : 'Failed'
                            : isOpSyncing
                              ? isAr
                                ? 'جاري الرفع...'
                                : 'Syncing...'
                              : isAr
                                ? 'في الانتظار'
                                : 'Pending'}
                        </span>
                      </div>

                      <div className='flex items-center gap-3 text-[11px] text-[#7a827b] dark:text-neutral-400 mt-0.5'>
                        <span className='inline-flex items-center gap-1'>
                          <Clock className='size-3' />
                          {formatTime(op.createdAt)}
                        </span>
                        {isInvoice && typeof op.grandTotal === 'number' && (
                          <span dir='ltr' className='font-mono font-bold text-[#101410] dark:text-neutral-200'>
                            {op.grandTotal.toFixed(2)} LE.
                          </span>
                        )}
                      </div>

                      {op.lastError && (
                        <p className='text-[10px] text-rose-600 dark:text-rose-400 font-semibold mt-1 flex items-center gap-1'>
                          <AlertTriangle className='size-3 shrink-0' />
                          <span className='truncate'>{op.lastError}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {isFailed && (
                    <div className='flex items-center gap-1.5 shrink-0'>
                      <button
                        type='button'
                        onClick={() => retryOp(op.clientOpId)}
                        className='h-8 px-2.5 rounded-lg bg-[#101410] dark:bg-white text-white dark:text-black text-[11px] font-bold flex items-center gap-1 cursor-pointer'
                        title={isAr ? 'إعادة المحاولة' : 'Retry'}
                      >
                        <RotateCw className='size-3' />
                        <span>{isAr ? 'إعادة' : 'Retry'}</span>
                      </button>
                      <button
                        type='button'
                        onClick={() => discardOp(op.clientOpId)}
                        className='size-8 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer'
                        title={isAr ? 'تجاهل العملية' : 'Discard'}
                      >
                        <Trash2 className='size-3.5' />
                      </button>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
