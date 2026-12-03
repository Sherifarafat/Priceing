import * as React from 'react'
import {
  Package,
  Briefcase,
  LayoutGrid,
} from 'lucide-react'
import { toast } from 'sonner'
import { useDirection } from '@/context/direction-provider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Product, Category, ServiceCategory, Offer } from '@/types/saas'
import type { POSCartItem } from '../types'
import { resolveProductActiveOffer } from '../lib/pos-pricing'

export interface PosSellableService {
  id: string
  name: string
  parentServiceName: string
  categoryId: string
  categoryName: string
  price: number
  description?: string
}

interface PosCatalogProps {
  products: Product[]
  categories: Category[]
  offers?: Offer[]
  serviceCategories?: ServiceCategory[]
  services?: PosSellableService[]
  cartItems: POSCartItem[]
  catalogMode: 'PRODUCTS' | 'SERVICES'
  onCatalogModeChange: (mode: 'PRODUCTS' | 'SERVICES') => void
  search: string
  onSearchChange: (val: string) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
  searchSubmitRef?: React.MutableRefObject<(() => void) | null>
  onAddToCart: (product: Product) => void
  onAddServiceToCart?: (service: PosSellableService) => void
  onBarcodeNotFound?: (barcode: string) => void
  isScannerPaused?: boolean
  isLoading?: boolean
}

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim()
}

function extractScannerChar(e: KeyboardEvent): string | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null
  if (
    e.key === 'Shift' ||
    e.key === 'Control' ||
    e.key === 'Alt' ||
    e.key === 'Meta' ||
    e.key === 'CapsLock' ||
    e.key === 'Dead'
  ) {
    return null
  }
  // Prefer physical key code for digits & Latin letters so scanning works even when Windows keyboard is Arabic
  if (e.code?.startsWith('Digit') && e.code.length === 6 && !e.shiftKey) {
    return e.code[5]
  }
  if (e.code?.startsWith('Numpad') && e.code.length === 7 && /\d/.test(e.code[6])) {
    return e.code[6]
  }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
    return e.shiftKey ? '_' : '-'
  }
  if (e.key && e.key.length === 1) {
    const normalized = normalizeDigits(e.key)
    if (/^[a-zA-Z0-9\-_./]$/.test(normalized)) {
      return normalized
    }
  }
  if (e.code?.startsWith('Key') && e.code.length === 4) {
    const letter = e.code[3]
    return e.shiftKey ? letter.toUpperCase() : letter.toLowerCase()
  }
  return null
}

export function PosCatalog({
  products,
  categories,
  offers = [],
  serviceCategories = [],
  services = [],
  cartItems,
  catalogMode,
  onCatalogModeChange,
  search,
  onSearchChange,
  searchInputRef,
  searchSubmitRef,
  onAddToCart,
  onAddServiceToCart,
  onBarcodeNotFound,
  isScannerPaused = false,
  isLoading = false,
}: PosCatalogProps) {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const [selectedCategory, setSelectedCategory] = React.useState<string>('ALL')
  const barcodeInputRef = searchInputRef
  const setSearch = onSearchChange
  const autoScanTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastHandledScanRef = React.useRef<{ code: string; at: number }>({ code: '', at: 0 })

  const handleSwitchMode = (next: 'PRODUCTS' | 'SERVICES') => {
    onCatalogModeChange(next)
    setSelectedCategory('ALL')
    setSearch('')
  }

  const findProductByBarcode = React.useCallback(
    (rawCode: string): Product | undefined => {
      const code = normalizeDigits(rawCode).toLowerCase()
      if (!code) return undefined
      const cleanCode = code.replace(/^0+/, '')
      return products.find((p) => {
        const pb = normalizeDigits(p.barcode || '').toLowerCase()
        const pbClean = pb.replace(/^0+/, '')
        return (
          (pb && pb === code) ||
          (pbClean && cleanCode && pbClean === cleanCode) ||
          p.id.toLowerCase() === code
        )
      })
    },
    [products]
  )

  const commitScannedBarcode = React.useCallback(
    (rawCode: string, notifyNotFound = false): boolean => {
      const normalized = normalizeDigits(rawCode)
      if (normalized.length < 2) return false

      const now = Date.now()
      // Prevent duplicate trigger from keydown + form submit on the exact same scan event
      if (
        lastHandledScanRef.current.code === normalized &&
        now - lastHandledScanRef.current.at < 180
      ) {
        return true
      }

      const matched = findProductByBarcode(normalized)
      if (matched) {
        lastHandledScanRef.current = { code: normalized, at: now }
        const availableStock = Math.max(0, matched.stocks ?? 0)
        const currentInCart = cartItems.find((i) => i.product.id === matched.id)?.quantity || 0
        onAddToCart(matched)
        setSearch('')
        if (availableStock > 0 && currentInCart < availableStock) {
          toast.success(isAr ? `تمت الإضافة: ${matched.name}` : `Added: ${matched.name}`, {
            duration: 1500,
          })
        }
        return true
      }

      if (notifyNotFound) {
        lastHandledScanRef.current = { code: normalized, at: now }
        setSearch('')
        onBarcodeNotFound?.(normalized)
      }
      return false
    },
    [findProductByBarcode, cartItems, onAddToCart, onBarcodeNotFound, isAr, setSearch]
  )

  // Global Hardware Barcode Scanner listener (CAPTURE phase):
  // Works from ANYWHERE on the POS screen without needing to focus the search input,
  // with or without Enter/Tab suffix, and even when Windows keyboard is set to Arabic.
  React.useEffect(() => {
    if (isScannerPaused) return

    let buffer = ''
    let fastKeystrokes = 0
    let lastKeyTime = 0
    let burstTimer: ReturnType<typeof setTimeout> | null = null

    const clearBurstTimer = () => {
      if (burstTimer) {
        clearTimeout(burstTimer)
        burstTimer = null
      }
    }

    const resetBuffer = () => {
      buffer = ''
      fastKeystrokes = 0
      clearBurstTimer()
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null
      const isInSearchInput = activeEl === barcodeInputRef.current
      const isInOtherTextInput = Boolean(
        activeEl &&
          !isInSearchInput &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.isContentEditable)
      )

      if (isInOtherTextInput) return

      // Ignore pure modifier keys without resetting lastKeyTime
      if (
        e.key === 'Shift' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'Meta' ||
        e.key === 'CapsLock'
      ) {
        return
      }

      // Scanner terminator key (Enter or Tab)
      if (e.key === 'Enter' || e.key === 'Tab') {
        const candidate =
          buffer.length >= 2
            ? buffer
            : isInSearchInput && barcodeInputRef.current
              ? barcodeInputRef.current.value
              : ''

        if (candidate.trim().length >= 2) {
          const exactMatch = findProductByBarcode(candidate)
          if (exactMatch) {
            e.preventDefault()
            e.stopPropagation()
            commitScannedBarcode(candidate, false)
            resetBuffer()
            return
          }
          // Outside search input, any scanned barcode ended with Enter/Tab should notify if not found
          // and MUST NOT accidentally click whatever button happened to be focused
          if (!isInSearchInput || fastKeystrokes >= 2) {
            e.preventDefault()
            e.stopPropagation()
            commitScannedBarcode(candidate, true)
            resetBuffer()
            return
          }
        }
        resetBuffer()
        return
      }

      const ch = extractScannerChar(e)
      if (!ch) return

      // If focus is on a <select> (e.g. Branch dropdown) or <button>, prevent hijacking
      if (activeEl && activeEl.tagName === 'SELECT') {
        activeEl.blur()
      }

      const now = Date.now()
      const charDiff = lastKeyTime > 0 ? now - lastKeyTime : 999
      lastKeyTime = now

      // Outside search input use a generous 500ms window so USB & slower Bluetooth scanners never break mid-code
      const resetGapMs = isInSearchInput ? 180 : 500
      if (charDiff > resetGapMs) {
        buffer = ch
        fastKeystrokes = 0
      } else {
        buffer += ch
        if (charDiff < 120) {
          fastKeystrokes++
        }
      }

      // Support scanners that do NOT send Enter/Tab at the end:
      // once characters stop arriving (160ms silence), auto-add if it matches an exact barcode
      clearBurstTimer()
      if (buffer.length >= 3 && (!isInSearchInput || fastKeystrokes >= 2)) {
        const snapshot = buffer
        burstTimer = setTimeout(() => {
          if (findProductByBarcode(snapshot)) {
            commitScannedBarcode(snapshot, false)
          }
          resetBuffer()
        }, 160)
      }
    }

    // Use capture phase (true) so focused buttons never swallow Enter/Space during a barcode scan
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      clearBurstTimer()
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isScannerPaused, findProductByBarcode, commitScannedBarcode])

  // Also auto-add if user pastes or scans directly into the search input without Enter
  React.useEffect(() => {
    if (autoScanTimerRef.current) {
      clearTimeout(autoScanTimerRef.current)
      autoScanTimerRef.current = null
    }
    const trimmed = normalizeDigits(search)
    if (trimmed.length < 3) return

    const exact = findProductByBarcode(trimmed)
    if (!exact) return

    // Brief 140ms wait so longer barcodes sharing a prefix finish typing before auto-adding
    autoScanTimerRef.current = setTimeout(() => {
      commitScannedBarcode(trimmed, false)
    }, 140)

    return () => {
      if (autoScanTimerRef.current) {
        clearTimeout(autoScanTimerRef.current)
        autoScanTimerRef.current = null
      }
    }
  }, [search, findProductByBarcode, commitScannedBarcode])

  // Filter products by category and search
  const filteredProducts = React.useMemo(() => {
    return products.filter((p) => {
      const matchesCategory =
        selectedCategory === 'ALL' || p.categoryId === selectedCategory
      const query = normalizeDigits(search).toLowerCase()
      const matchesSearch =
        !query ||
        (p.name || '').toLowerCase().includes(query) ||
        normalizeDigits(p.barcode || '').toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
  }, [products, selectedCategory, search])

  const filteredServices = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    return services.filter((svc) => {
      const matchesCategory = selectedCategory === 'ALL' || svc.categoryId === selectedCategory
      const matchesSearch =
        !query ||
        svc.name.toLowerCase().includes(query) ||
        svc.parentServiceName.toLowerCase().includes(query) ||
        svc.categoryName.toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
  }, [services, selectedCategory, search])

  // Barcode input submit (Enter key in header search box)
  const handleBarcodeSubmit = React.useCallback(() => {
    if (!search.trim()) return

    if (catalogMode === 'SERVICES') {
      const firstSvc = filteredServices[0]
      if (firstSvc && onAddServiceToCart) {
        onAddServiceToCart(firstSvc)
        setSearch('')
      }
      return
    }

    if (commitScannedBarcode(search, false)) return

    // Fallback: match by product name if user manually typed a name and pressed Enter
    const query = search.trim().toLowerCase()
    const matched = products.find(
      (p) =>
        (p.name || '').toLowerCase() === query ||
        (p.name || '').toLowerCase().includes(query)
    )
    if (matched) {
      onAddToCart(matched)
      setSearch('')
    } else {
      onBarcodeNotFound?.(search.trim())
    }
  }, [
    search,
    catalogMode,
    filteredServices,
    onAddServiceToCart,
    setSearch,
    commitScannedBarcode,
    products,
    onAddToCart,
    onBarcodeNotFound,
  ])

  React.useEffect(() => {
    if (searchSubmitRef) {
      searchSubmitRef.current = handleBarcodeSubmit
    }
    return () => {
      if (searchSubmitRef) {
        searchSubmitRef.current = null
      }
    }
  }, [searchSubmitRef, handleBarcodeSubmit])

  return (
    <main className='h-full min-h-0 flex flex-col overflow-hidden transition-colors'>
      {/* ── Top Controls: Switch (Right) & Category Dropdown (Left) ── */}
      <div
        className={`flex items-center justify-between gap-3 mb-3 shrink-0 flex-wrap ${
          isAr ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        {/* Right: Segmented Products <-> Services Switch */}
        <div className='grid grid-cols-2 sm:inline-flex w-full sm:w-auto items-center p-1 rounded-[12px] bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 shadow-[0_2px_10px_rgba(16,32,16,0.024)] dark:shadow-none'>
          <button
            type='button'
            onClick={() => handleSwitchMode('PRODUCTS')}
            className={`h-8 px-3 sm:px-3.5 rounded-[9px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              catalogMode === 'PRODUCTS'
                ? 'bg-[#101410] text-white dark:bg-white dark:text-black shadow-xs'
                : 'text-[#59635a] dark:text-neutral-300 hover:text-[#101410] dark:hover:text-white'
            }`}
          >
            <Package className='size-3.5' />
            <span>{isAr ? 'المنتجات' : 'Products'}</span>
            <span className='font-mono text-[10px] opacity-75'>({products.length})</span>
          </button>
          <button
            type='button'
            onClick={() => handleSwitchMode('SERVICES')}
            className={`h-8 px-3 sm:px-3.5 rounded-[9px] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              catalogMode === 'SERVICES'
                ? 'bg-[#101410] text-white dark:bg-white dark:text-black shadow-xs'
                : 'text-[#59635a] dark:text-neutral-300 hover:text-[#101410] dark:hover:text-white'
            }`}
          >
            <Briefcase className='size-3.5' />
            <span>{isAr ? 'الخدمات' : 'Services'}</span>
            <span className='font-mono text-[10px] opacity-75'>({services.length})</span>
          </button>
        </div>

        {/* Left: Portal-Driven Category Filter Dropdown (Products OR Services) */}
        <div className='w-full sm:w-auto sm:min-w-[215px]'>
          <Select value={selectedCategory} onValueChange={setSelectedCategory} dir={dir}>
            <SelectTrigger className='w-full h-10 rounded-[12px] bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800 text-xs font-bold text-[#101410] dark:text-neutral-100 shadow-[0_2px_10px_rgba(16,32,16,0.024)] dark:shadow-none px-3.5 gap-2 cursor-pointer'>
              <div className='flex items-center gap-2 truncate'>
                <LayoutGrid className='size-3.5 text-[#7a827b] dark:text-neutral-400 shrink-0' />
                <SelectValue placeholder={isAr ? 'اختر التصنيف' : 'Select category'} />
              </div>
            </SelectTrigger>
            <SelectContent
              dir={dir}
              className='rounded-[12px] bg-white dark:bg-[#1E1F20] border-[#e8ece8] dark:border-neutral-800'
            >
              <SelectItem value='ALL' className='text-xs font-bold cursor-pointer'>
                {catalogMode === 'PRODUCTS'
                  ? isAr
                    ? `كل الأقسام (${products.length})`
                    : `All Categories (${products.length})`
                  : isAr
                    ? `كل التصنيفات (${services.length})`
                    : `All Categories (${services.length})`}
              </SelectItem>

              {catalogMode === 'PRODUCTS'
                ? categories.map((cat) => {
                    const count = products.filter((p) => p.categoryId === cat.id).length
                    return (
                      <SelectItem
                        key={cat.id}
                        value={cat.id}
                        className='text-xs font-semibold cursor-pointer'
                      >
                        {cat.name} ({count})
                      </SelectItem>
                    )
                  })
                : serviceCategories.map((cat) => {
                    const count = services.filter((s) => s.categoryId === cat.id).length
                    return (
                      <SelectItem
                        key={cat.id}
                        value={cat.id}
                        className='text-xs font-semibold cursor-pointer'
                      >
                        {cat.name} ({count})
                      </SelectItem>
                    )
                  })}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Cards Grid (Scrollable — built directly from items) ── */}
      <div className='flex-1 min-h-0 overflow-y-auto pe-1 pb-1'>
        {isLoading && products.length === 0 && services.length === 0 ? (
          <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 pt-2'>
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={`pos-skel-${i}`}
                className='rounded-[16px] bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 p-2.5 space-y-2.5 animate-pulse'
              >
                <div className='aspect-square w-full rounded-[12px] bg-[#f0f3f0] dark:bg-[#282A2C]' />
                <div className='h-3.5 w-3/4 rounded bg-[#f0f3f0] dark:bg-[#282A2C]' />
                <div className='flex items-center justify-between'>
                  <div className='h-4 w-16 rounded bg-[#f0f3f0] dark:bg-[#282A2C]' />
                  <div className='h-4 w-10 rounded-full bg-[#f0f3f0] dark:bg-[#282A2C]' />
                </div>
              </div>
            ))}
          </div>
        ) : catalogMode === 'SERVICES' ? (
          filteredServices.length === 0 ? (
            <div className='text-center py-16 px-4 bg-white dark:bg-[#1E1F20] rounded-[16px] border border-dashed border-[#e8ece8] dark:border-neutral-800 text-[#7a827b] dark:text-neutral-400 my-auto'>
              <Briefcase className='size-10 mx-auto mb-2 text-[#929a92] dark:text-neutral-500' />
              <p className='font-bold text-sm text-[#101410] dark:text-neutral-100'>
                {isAr ? 'لا توجد خدمات مسجلة في هذا التصنيف' : 'No services found in this category'}
              </p>
              <p className='text-xs mt-1 text-[#7a827b] dark:text-neutral-400 max-w-sm mx-auto'>
                {isAr
                  ? 'يمكنك إضافة الخدمات وتصنيفاتها من الداشبورد ← الخدمات'
                  : 'Add services & categories from Dashboard → Services'}
              </p>
            </div>
          ) : (
            <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 pt-2'>
              {filteredServices.map((svc) => {
                const cartKey = `svc-${svc.id}`
                const inCartItem = cartItems.find((i) => i.product.id === cartKey)
                const qtyInCart = inCartItem?.quantity || 0

                return (
                  <button
                    key={svc.id}
                    type='button'
                    onClick={() => onAddServiceToCart?.(svc)}
                    className={`group relative p-3.5 rounded-[14px] border text-center bg-white dark:bg-[#1E1F20] hover:dark:bg-[#242628] transition-all hover:border-[#101410] dark:hover:border-neutral-500 hover:-translate-y-0.5 hover:shadow-[0_7px_18px_rgba(16,32,16,0.06)] dark:hover:shadow-none flex items-center justify-center cursor-pointer min-h-[115px] ${
                      qtyInCart > 0
                        ? 'border-[#101410] dark:border-white shadow-xs dark:shadow-none ring-1 ring-[#101410] dark:ring-white'
                        : 'border-[#e8ece8] dark:border-neutral-800'
                    }`}
                  >
                    {qtyInCart > 0 && (
                      <span className='absolute -top-2 -end-2 z-10 size-6 rounded-full bg-[#101410] dark:bg-white text-white dark:text-black text-xs font-black flex items-center justify-center shadow-sm ring-2 ring-[#f5f7f5] dark:ring-[#131314]'>
                        {qtyInCart}
                      </span>
                    )}

                    <h3 className='font-black text-sm text-[#101410] dark:text-neutral-100 line-clamp-3 leading-snug text-center w-full'>
                      {svc.name}
                    </h3>
                  </button>
                )
              })}
            </div>
          )
        ) : filteredProducts.length === 0 ? (
          <div className='text-center py-16 px-4 bg-white dark:bg-[#1E1F20] rounded-[16px] border border-dashed border-[#e8ece8] dark:border-neutral-800 text-[#7a827b] dark:text-neutral-400 my-auto'>
            <Package className='size-10 mx-auto mb-2 text-[#929a92] dark:text-neutral-500' />
            <p className='font-bold text-sm text-[#101410] dark:text-neutral-100'>
              {isAr ? 'لا توجد منتجات مسجلة لهذا المتجر أو الفرع' : 'No products found for this store or branch'}
            </p>
            <p className='text-xs mt-1 text-[#7a827b] dark:text-neutral-400 max-w-sm mx-auto'>
              {isAr
                ? 'تأكد من تحديد الفرع المناسب أو قم بإضافة المنتجات من لوحة التحكم'
                : 'Make sure the right branch is selected or add products from the dashboard'}
            </p>
          </div>
        ) : (
          <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 pt-2'>
            {filteredProducts.map((prod) => {
              const inCartItem = cartItems.find((i) => i.product.id === prod.id)
              const qtyInCart = inCartItem?.quantity || 0
              const stockQty = Math.max(0, prod.stocks ?? 0)
              const isOutOfStock = stockQty === 0
              const isLowStock = stockQty > 0 && stockQty <= 5
              const activeOffer = resolveProductActiveOffer(prod, offers)

              return (
                <button
                  key={prod.id}
                  type='button'
                  onClick={() => onAddToCart(prod)}
                  className={`group relative p-2.5 rounded-[14px] border text-start bg-white dark:bg-[#1E1F20] transition-all flex flex-col justify-between ${
                    isOutOfStock
                      ? 'opacity-65 border-[#e8ece8] dark:border-neutral-800 cursor-not-allowed'
                      : qtyInCart > 0
                        ? 'hover:dark:bg-[#242628] border-[#101410] dark:border-white shadow-xs dark:shadow-none ring-1 ring-[#101410] dark:ring-white hover:-translate-y-0.5 cursor-pointer'
                        : 'hover:dark:bg-[#242628] border-[#e8ece8] dark:border-neutral-800 hover:border-[#101410] dark:hover:border-neutral-500 hover:-translate-y-0.5 hover:shadow-[0_7px_18px_rgba(16,32,16,0.06)] dark:hover:shadow-none cursor-pointer'
                  }`}
                >
                  {/* Cart Quantity Badge */}
                  {qtyInCart > 0 && (
                    <span className='absolute -top-2 -end-2 z-10 size-6 rounded-full bg-[#101410] dark:bg-white text-white dark:text-black text-xs font-black flex items-center justify-center shadow-sm ring-2 ring-[#f5f7f5] dark:ring-[#131314]'>
                      {qtyInCart}
                    </span>
                  )}

                  <div className='w-full'>
                    {/* Square Product Image (Full-bleed studio framing + live stock badge) */}
                    <div className='relative w-full aspect-square rounded-[12px] bg-[#f4f5f4] dark:bg-[#282A2C] flex items-center justify-center mb-2.5 overflow-hidden border border-[#edf1ed] dark:border-neutral-800'>
                      {prod.imageUrl ? (
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          loading='lazy'
                          className={`w-full h-full object-cover object-center transition-transform duration-300 ${
                            isOutOfStock ? 'grayscale-[55%]' : 'group-hover:scale-105'
                          }`}
                        />
                      ) : (
                        <Package className='size-8 text-[#929a92]' />
                      )}

                      {/* Live Warehouse Stock Pill */}
                      {isOutOfStock ? (
                        <div className='absolute inset-0 bg-black/45 flex items-center justify-center p-2'>
                          <span className='px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black shadow-sm'>
                            {isAr ? 'نفذ من المخزن' : 'Out of Stock'}
                          </span>
                        </div>
                      ) : (
                        <>
                          <span
                            className={`absolute top-1.5 start-1.5 px-2 py-0.5 rounded-full text-[10px] font-black font-mono backdrop-blur-xs shadow-2xs ${
                              isLowStock
                                ? 'bg-amber-500/90 text-white'
                                : 'bg-black/65 text-white'
                            }`}
                          >
                            {isAr ? `متبقي ${stockQty}` : `${stockQty} left`}
                          </span>
                          {activeOffer && (
                            <span
                              dir='ltr'
                              title={activeOffer.title}
                              className='absolute bottom-1.5 end-1.5 px-2 py-0.5 rounded-full bg-[#00d632] text-[#061006] text-[10px] font-black font-mono shadow-xs'
                            >
                              {activeOffer.discountType === 'PERCENTAGE'
                                ? `-${activeOffer.discountValue}%`
                                : `-E£${activeOffer.discountValue}`}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Product Name */}
                    <h3 className='font-extrabold text-xs text-[#101410] dark:text-neutral-100 line-clamp-2 leading-snug min-h-[2.1rem]'>
                      {prod.name}
                    </h3>
                  </div>

                  {/* Meta & Price */}
                  <div className='w-full mt-1.5 pt-1.5 border-t border-[#f0f2f0] dark:border-neutral-800/80 flex items-center justify-between gap-1'>
                    <span className='text-[9px] text-[#7a827b] dark:text-neutral-500 font-mono truncate max-w-[70px]'>
                      {prod.barcode || (isAr ? 'بدون باركود' : 'No code')}
                    </span>
                    {activeOffer ? (
                      <div className='flex items-baseline gap-1.5 shrink-0' dir='ltr'>
                        <span className='text-[10px] font-mono line-through text-[#8c948d] dark:text-neutral-500'>
                          {activeOffer.originalPrice.toFixed(2)}
                        </span>
                        <strong className='text-xs font-black text-[#059624] dark:text-[#3EEA85] font-mono'>
                          E£ {activeOffer.discountedPrice.toFixed(2)}
                        </strong>
                      </div>
                    ) : (
                      <strong className='text-xs font-black text-[#111] dark:text-white font-mono shrink-0' dir='ltr'>
                        E£ {prod.price.toFixed(2)}
                      </strong>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
