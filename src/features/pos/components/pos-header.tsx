import * as React from 'react'
import {
  Lock,
  Maximize2,
  Minimize2,
  MapPin,
  LogOut,
  Globe,
  Sun,
  Moon,
  RotateCcw,
  Barcode,
  Search,
  X,
  PauseCircle,
  FileSearch,
  Wifi,
  WifiOff,
  RefreshCw,
  MoreVertical,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDirection } from '@/context/direction-provider'
import { useTheme } from '@/context/theme-provider'
import { setCookie } from '@/lib/cookies'
import type { Merchant, Branch, User } from '@/types/saas'

interface PosHeaderProps {
  merchant: Merchant
  branch: Branch | null
  branches: Branch[]
  isBranchLocked?: boolean
  cashier: User
  catalogMode?: 'PRODUCTS' | 'SERVICES'
  searchQuery?: string
  onSearchChange?: (val: string) => void
  onSearchSubmit?: () => void
  searchInputRef?: React.RefObject<HTMLInputElement | null>
  heldOrdersCount?: number
  onOpenHeldOrders?: () => void
  onOpenInvoiceSearch?: () => void
  isOnline?: boolean
  isSyncing?: boolean
  pendingSyncCount?: number
  onOpenOfflineQueue?: () => void
  onSelectBranch: (branch: Branch) => void
  onOpenReturns?: () => void
  onLockTerminal: () => void
  onExitPOS?: () => void
}

export function PosHeader({
  merchant,
  branch,
  branches,
  isBranchLocked = false,
  cashier,
  catalogMode = 'PRODUCTS',
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  searchInputRef,
  heldOrdersCount = 0,
  onOpenHeldOrders,
  onOpenInvoiceSearch,
  isOnline = true,
  isSyncing = false,
  pendingSyncCount = 0,
  onOpenOfflineQueue,
  onSelectBranch,
  onOpenReturns,
  onLockTerminal,
  onExitPOS,
}: PosHeaderProps) {
  const { dir, setDir } = useDirection()
  const { resolvedTheme, setTheme } = useTheme()
  const isAr = dir === 'rtl'
  const isDark = resolvedTheme === 'dark'
  const [isFullscreen, setIsFullscreen] = React.useState<boolean>(false)

  const toggleLanguage = () => {
    const nextLang = isAr ? 'en' : 'ar'
    setCookie('app_language', nextLang, 60 * 60 * 24 * 365)
    document.documentElement.lang = nextLang
    setDir(nextLang === 'ar' ? 'rtl' : 'ltr')
  }

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark')
  }

  // Fullscreen listener
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {})
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {})
    }
  }

  return (
    <header className='bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 rounded-[16px] sm:rounded-[18px] p-2.5 sm:p-4 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-4 shadow-[0_4px_18px_rgba(16,32,16,0.024)] dark:shadow-none select-none transition-colors'>
      {/* ── Start: Store Brand & Branch ── */}
      <div className='flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 lg:flex-initial lg:shrink-0'>
        {merchant.logo ? (
          <img
            src={merchant.logo}
            alt={merchant.name}
            className='size-9 sm:size-11 rounded-[12px] sm:rounded-[14px] object-cover border border-[#e8ece8] dark:border-neutral-800 shadow-xs shrink-0'
          />
        ) : (
          <div className='size-9 sm:size-11 rounded-[12px] sm:rounded-[14px] bg-[#101410] dark:bg-white text-white dark:text-black flex items-center justify-center font-black text-lg sm:text-2xl shadow-xs shrink-0'>
            {merchant.name ? merchant.name.charAt(0).toUpperCase() : 'G'}
          </div>
        )}

        <div className='min-w-0'>
          <div className='flex items-center gap-1.5 sm:gap-2 min-w-0'>
            <span className='font-black text-base sm:text-xl tracking-tight text-[#101410] dark:text-neutral-100 truncate'>
              {merchant.name || '.GREEN'}
            </span>
            <span className='hidden sm:inline-block text-[10px] text-[#59635a] dark:text-neutral-200 bg-[#f2f5f2] dark:bg-neutral-800 px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wider shrink-0'>
              POS
            </span>
          </div>
          {/* Mobile inline branch name & address underneath merchant name */}
          <div className='sm:hidden text-[11px] text-[#7a827b] dark:text-neutral-400 font-bold truncate flex items-center gap-1'>
            <MapPin className='size-3 shrink-0' />
            <span className='truncate'>
              {branch?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')}
              {branch?.address ? ` · ${branch.address}` : ''}
            </span>
          </div>
          <div className='hidden sm:block text-[11px] text-[#7a827b] dark:text-neutral-400 font-bold tracking-wider'>
            {isAr ? 'نقطة بيع سريعة وذكية' : 'SELL MORE. PRINT LESS.'}
          </div>
        </div>

        {/* Branch Name & Address underneath (Tablet/Desktop) */}
        <div className='hidden sm:flex items-start gap-2 ms-2 sm:ms-3 ps-2.5 sm:ps-3 border-s border-[#e8ece8] dark:border-neutral-800 max-w-[240px] sm:max-w-[280px] min-w-0'>
          <MapPin className='size-4 text-[#59635a] dark:text-neutral-400 shrink-0 mt-0.5' />
          <div className='min-w-0 leading-tight'>
            {!isBranchLocked && branches.length > 1 ? (
              <select
                value={branch?.id || ''}
                onChange={(e) => {
                  const b = branches.find((item) => item.id === e.target.value)
                  if (b) onSelectBranch(b)
                }}
                className='bg-transparent text-xs sm:text-sm text-[#101410] dark:text-neutral-100 font-black cursor-pointer border-none focus:outline-none p-0 max-w-full truncate'
              >
                {branches.map((b) => (
                  <option
                    key={b.id}
                    value={b.id}
                    className='bg-white dark:bg-[#242628] text-[#101410] dark:text-neutral-100'
                  >
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className='text-xs sm:text-sm text-[#101410] dark:text-neutral-100 font-black truncate'>
                {branch?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')}
              </p>
            )}
            {branch?.address && (
              <p
                className='text-[11px] text-[#7a827b] dark:text-neutral-400 font-medium truncate mt-0.5'
                title={branch.address}
              >
                {branch.address}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── Center: Global POS Search & Barcode Scanner Input ── */}
      {onSearchChange && (
        <div className='order-3 lg:order-2 w-full lg:flex-1 flex items-center justify-center lg:px-3 min-w-0'>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSearchSubmit?.()
            }}
            className='relative w-full lg:max-w-[400px] xl:max-w-[460px]'
          >
            {catalogMode === 'PRODUCTS' ? (
              <Barcode className='size-4 text-[#7a827b] dark:text-neutral-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none' />
            ) : (
              <Search className='size-4 text-[#7a827b] dark:text-neutral-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none' />
            )}
            <input
              ref={searchInputRef}
              type='text'
              placeholder={
                catalogMode === 'PRODUCTS'
                  ? isAr
                    ? 'بحث عن منتج أو مسح باركود...'
                    : 'Search product or scan barcode...'
                  : isAr
                    ? 'ابحث عن خدمة...'
                    : 'Search services...'
              }
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className='w-full h-10 ps-10 pe-9 text-sm border border-[#e8ece8] dark:border-neutral-800 rounded-[12px] outline-none focus:border-[#101410] dark:focus:border-neutral-400 bg-[#f7f9f7] dark:bg-[#242628] text-[#101410] dark:text-neutral-100 transition-colors placeholder:text-[#929a92] dark:placeholder:text-neutral-500'
            />
            {searchQuery && (
              <button
                type='button'
                onClick={() => onSearchChange('')}
                className='absolute end-2.5 top-1/2 -translate-y-1/2 size-6 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#7a827b] dark:text-neutral-400 flex items-center justify-center cursor-pointer transition-colors'
                title={isAr ? 'مسح البحث' : 'Clear search'}
              >
                <X className='size-3.5' />
              </button>
            )}
          </form>
        </div>
      )}

      {/* ── End: Mobile Compact Actions (< lg) + Full Desktop Actions (lg+) ── */}
      <div className='order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2.5 shrink-0'>
        {/* Mobile Compact Actions Bar (< lg) */}
        <div className='flex lg:hidden items-center gap-1.5'>
          {onOpenOfflineQueue && (
            <button
              type='button'
              onClick={onOpenOfflineQueue}
              className={`h-9 px-2.5 rounded-full flex items-center justify-center gap-1 text-xs font-black cursor-pointer ${
                !isOnline
                  ? 'bg-amber-500 text-black'
                  : pendingSyncCount > 0
                    ? 'bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : 'bg-[#f2f5f2] dark:bg-[#282A2C] text-[#101410] dark:text-neutral-100'
              }`}
              title={isAr ? 'حالة الاتصال والمزامنة' : 'Connection & Sync'}
            >
              {isSyncing ? (
                <RefreshCw className='size-3.5 animate-spin' />
              ) : !isOnline ? (
                <WifiOff className='size-3.5' />
              ) : (
                <Wifi className='size-3.5' />
              )}
              {pendingSyncCount > 0 && (
                <span className='font-mono text-[10px] font-black'>{pendingSyncCount}</span>
              )}
            </button>
          )}

          {onOpenHeldOrders && (
            <button
              type='button'
              onClick={onOpenHeldOrders}
              className={`h-9 px-2.5 rounded-full flex items-center justify-center gap-1 text-xs font-black cursor-pointer ${
                heldOrdersCount > 0
                  ? 'bg-[#101410] dark:bg-white text-white dark:text-black'
                  : 'bg-[#f2f5f2] dark:bg-[#282A2C] text-[#101410] dark:text-neutral-100'
              }`}
              title={isAr ? 'الفواتير المعلقة' : 'Held Orders'}
            >
              <PauseCircle className='size-4' />
              {heldOrdersCount > 0 && (
                <span className='font-mono text-[10px] font-black'>{heldOrdersCount}</span>
              )}
            </button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type='button'
                className='size-9 rounded-full bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#323538] text-[#101410] dark:text-neutral-100 flex items-center justify-center cursor-pointer'
                title={isAr ? 'المزيد' : 'Menu'}
              >
                <MoreVertical className='size-4' />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-52 rounded-2xl p-1.5'>
              <div className='px-2.5 py-2 border-b border-border/60 mb-1'>
                <p className='text-xs font-black truncate'>{cashier.name}</p>
                {!isBranchLocked && branches.length > 1 ? (
                  <select
                    value={branch?.id || ''}
                    onChange={(e) => {
                      const b = branches.find((item) => item.id === e.target.value)
                      if (b) onSelectBranch(b)
                    }}
                    className='mt-1 w-full rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-bold'
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className='text-[11px] text-muted-foreground truncate'>
                    {branch?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')}
                  </p>
                )}
              </div>

              {onOpenInvoiceSearch && (
                <DropdownMenuItem onClick={onOpenInvoiceSearch} className='gap-2 text-xs font-semibold cursor-pointer'>
                  <FileSearch className='size-4' />
                  <span>{isAr ? 'البحث في الفواتير' : 'Search Invoices'}</span>
                </DropdownMenuItem>
              )}
              {onOpenReturns && (
                <DropdownMenuItem onClick={onOpenReturns} className='gap-2 text-xs font-semibold cursor-pointer'>
                  <RotateCcw className='size-4' />
                  <span>{isAr ? 'المرتجعات' : 'Returns'}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={toggleLanguage} className='gap-2 text-xs font-semibold cursor-pointer'>
                <Globe className='size-4' />
                <span>{isAr ? 'Switch to English' : 'التبديل إلى العربية'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={toggleTheme} className='gap-2 text-xs font-semibold cursor-pointer'>
                {isDark ? <Sun className='size-4' /> : <Moon className='size-4' />}
                <span>{isDark ? (isAr ? 'الوضع الفاتح' : 'Light Mode') : (isAr ? 'الوضع الليلي' : 'Dark Mode')}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLockTerminal} className='gap-2 text-xs font-semibold cursor-pointer'>
                <Lock className='size-4' />
                <span>{isAr ? 'قفل الشاشة (PIN)' : 'Lock Terminal'}</span>
              </DropdownMenuItem>
              {onExitPOS && (
                <DropdownMenuItem onClick={onExitPOS} className='gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer'>
                  <LogOut className='size-4' />
                  <span>{isAr ? 'الخروج من نقطة البيع' : 'Exit POS'}</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Full Desktop Actions Bar (lg+) */}
        <div className='hidden lg:flex items-center gap-2 sm:gap-2.5 flex-row-reverse'>
        {/* Cashier Circular Avatar (Neutral in Light Mode, signature green in Dark Mode) */}
        <div
          className='size-9 sm:size-10 rounded-full bg-[#101410] text-white dark:bg-[#00d632] dark:text-[#061006] font-black text-sm flex items-center justify-center shadow-xs select-none'
          title={isAr ? `كاشير: ${cashier.name}` : `Cashier: ${cashier.name}`}
        >
          {cashier.name ? cashier.name.charAt(0).toUpperCase() : 'C'}
        </div>

        {/* Lock Terminal Button */}
        <button
          type='button'
          onClick={onLockTerminal}
          className='size-9 sm:size-10 rounded-full bg-[#101410] hover:bg-black text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-black flex items-center justify-center transition-all shadow-xs cursor-pointer active:scale-95'
          title={isAr ? 'قفل الشاشة بالرقم السري' : 'Lock Terminal (PIN)'}
        >
          <Lock className='size-4' />
        </button>

        {/* Returns Action Button */}
        {onOpenReturns && (
          <button
            type='button'
            onClick={onOpenReturns}
            className='h-9 sm:h-10 px-3 rounded-full bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#323538] text-[#101410] dark:text-neutral-100 flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 text-xs font-black'
            title={isAr ? 'مرتجع فاتورة (كامل أو جزئي)' : 'Invoice Returns (Full / Partial)'}
          >
            <RotateCcw className='size-4' />
            <span className='hidden xl:inline'>{isAr ? 'المرتجعات' : 'Returns'}</span>
          </button>
        )}

        {/* Invoice Lookup / Search Button */}
        {onOpenInvoiceSearch && (
          <button
            type='button'
            onClick={onOpenInvoiceSearch}
            className='h-9 sm:h-10 px-3 rounded-full bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#323538] text-[#101410] dark:text-neutral-100 flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 text-xs font-black'
            title={isAr ? 'البحث عن فاتورة سابقة وإعادة الطباعة' : 'Search & Reprint Invoices'}
          >
            <FileSearch className='size-4' />
            <span className='hidden xl:inline'>{isAr ? 'الفواتير' : 'Invoices'}</span>
          </button>
        )}

        {/* Held Orders Button with Live Counter */}
        {onOpenHeldOrders && (
          <button
            type='button'
            onClick={onOpenHeldOrders}
            className={`relative h-9 sm:h-10 px-3 rounded-full flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 text-xs font-black ${
              heldOrdersCount > 0
                ? 'bg-[#101410] dark:bg-white text-white dark:text-black border border-[#101410] dark:border-white'
                : 'bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#323538] text-[#101410] dark:text-neutral-100'
            }`}
            title={isAr ? 'الفواتير المعلقة (Hold Orders)' : 'Held Orders'}
          >
            <PauseCircle className='size-4' />
            <span className='hidden xl:inline'>{isAr ? 'المعلقة' : 'Held'}</span>
            {heldOrdersCount > 0 && (
              <span className='min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#101410] dark:bg-black dark:text-white text-[10px] font-mono font-black flex items-center justify-center'>
                {heldOrdersCount}
              </span>
            )}
          </button>
        )}

        {/* Offline Mode / Sync Status Pill */}
        {onOpenOfflineQueue && (
          <button
            type='button'
            onClick={onOpenOfflineQueue}
            className={`relative h-9 sm:h-10 px-3 rounded-full flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 text-xs font-black ${
              !isOnline
                ? 'bg-amber-500 text-black hover:bg-amber-400'
                : isSyncing
                  ? 'bg-[#101410] dark:bg-white text-white dark:text-black'
                  : pendingSyncCount > 0
                    ? 'bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : 'bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#323538] text-[#101410] dark:text-neutral-100'
            }`}
            title={
              !isOnline
                ? isAr
                  ? 'وضع الأوفلاين نشط — اضغط لعرض قائمة المزامنة'
                  : 'Offline Mode Active — Click to view sync queue'
                : isSyncing
                  ? isAr
                    ? 'جاري مزامنة الفواتير...'
                    : 'Syncing offline transactions...'
                  : isAr
                    ? 'متصل — اضغط لعرض حالة المزامنة'
                    : 'Online — Click to view sync status'
            }
          >
            {isSyncing ? (
              <RefreshCw className='size-3.5 animate-spin' />
            ) : !isOnline ? (
              <WifiOff className='size-3.5' />
            ) : (
              <Wifi className='size-3.5' />
            )}
            <span className='hidden xl:inline'>
              {isSyncing
                ? isAr
                  ? 'مزامنة...'
                  : 'Syncing...'
                : !isOnline
                  ? isAr
                    ? 'أوفلاين'
                    : 'Offline'
                  : isAr
                    ? 'متصل'
                    : 'Online'}
            </span>
            {pendingSyncCount > 0 && (
              <span className='min-w-[18px] h-[18px] px-1 rounded-full bg-black text-white dark:bg-black dark:text-amber-300 text-[10px] font-mono font-black flex items-center justify-center'>
                {pendingSyncCount}
              </span>
            )}
          </button>
        )}

        {/* Language Toggle Button (Next to Lock) */}
        <button
          type='button'
          onClick={toggleLanguage}
          className='h-9 sm:h-10 px-3 rounded-full bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#262c27] text-[#101410] dark:text-neutral-100 flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 text-xs font-black'
          title={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
        >
          <Globe className='size-4' />
          <span>{isAr ? 'EN' : 'عربي'}</span>
        </button>

        {/* Dark / Light Mode Toggle Button */}
        <button
          type='button'
          onClick={toggleTheme}
          className='size-9 sm:size-10 rounded-full bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#262c27] text-[#101410] dark:text-neutral-100 flex items-center justify-center transition-all shadow-xs cursor-pointer active:scale-95'
          title={
            isDark
              ? isAr
                ? 'الوضع الفاتح'
                : 'Light Mode'
              : isAr
                ? 'الوضع الليلي'
                : 'Dark Mode'
          }
        >
          {isDark ? <Sun className='size-4' /> : <Moon className='size-4' />}
        </button>

        {/* Fullscreen Button */}
        <button
          type='button'
          onClick={toggleFullscreen}
          className='size-9 sm:size-10 rounded-full bg-[#f2f5f2] hover:bg-[#e4e9e4] dark:bg-[#282A2C] dark:hover:bg-[#262c27] text-[#101410] dark:text-neutral-100 flex items-center justify-center transition-all shadow-xs cursor-pointer active:scale-95'
          title={
            isFullscreen
              ? isAr
                ? 'إلغاء ملء الشاشة'
                : 'Exit Fullscreen'
              : isAr
                ? 'ملء الشاشة'
                : 'Fullscreen'
          }
        >
          {isFullscreen ? <Minimize2 className='size-4' /> : <Maximize2 className='size-4' />}
        </button>

        {/* Exit POS (hidden in standalone merchant POS mode) */}
        {onExitPOS && (
          <button
            type='button'
            onClick={onExitPOS}
            className='size-9 sm:size-10 rounded-full bg-[#f2f5f2] hover:bg-rose-50 dark:bg-[#282A2C] dark:hover:bg-rose-950/50 text-[#7a827b] dark:text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-all shadow-xs cursor-pointer active:scale-95'
            title={isAr ? 'الخروج من نقطة البيع' : 'Exit POS'}
          >
            <LogOut className='size-4' />
          </button>
        )}
        </div>
      </div>
    </header>
  )
}
