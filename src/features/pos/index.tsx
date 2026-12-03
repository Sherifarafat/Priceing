import * as React from 'react'
import { ShoppingBag, ChevronUp, Loader2, ShieldAlert, RefreshCw } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { useSaaSStore } from '@/lib/saas-store'
import { api, isOfflineNetworkError } from '@/lib/api-client'
import {
  enqueueOfflineOp,
  generateClientOpId,
  loadOfflineHeldOrders,
  loadPosSnapshot,
  saveOfflineHeldOrders,
  savePosSnapshot,
} from '@/lib/pos-offline-db'
import {
  cancelPendingOfflineHeldCreate,
  initOfflineEngine,
  registerOfflineSyncCallback,
  useOfflineSyncStore,
} from '@/lib/pos-offline-sync'
import { getLockedPosMerchantId, lockStandalonePosTab } from '@/lib/pos-lock'
import { useDirection } from '@/context/direction-provider'
import { DemoModeBanner } from '@/components/layout/demo-mode-banner'
import { PosPinScreen } from './components/pos-pin-screen'
import { PosHeader } from './components/pos-header'
import { PosCatalog, type PosSellableService } from './components/pos-catalog'
import { PosCart } from './components/pos-cart'
import { PosCheckoutModal } from './components/pos-checkout-modal'
import { PosReturnModal } from './components/pos-return-modal'
import { PosHeldOrdersModal } from './components/pos-held-orders-modal'
import { PosInvoiceSearchModal } from './components/pos-invoice-search-modal'
import { PosOfflineQueueModal } from './components/pos-offline-queue-modal'
import { calculatePosTotals, type ItemDiscountMeta } from './lib/pos-pricing'
import type { POSCartItem, PaymentMethod, HeldOrder } from './types'
import type { Branch, User, Product, Invoice, Merchant, Category } from '@/types/saas'
import { toast } from 'sonner'

// Pleasant POS audio beep synthesizer
function playBeep(type: 'scan' | 'success' | 'error') {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioContext) return
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)

    if (type === 'scan') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, ctx.currentTime) // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.1)
    } else if (type === 'success') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(523.25, ctx.currentTime) // C5
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08) // E5
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16) // G5
      gain.gain.setValueAtTime(0.2, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.3)
    } else if (type === 'error') {
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(220, ctx.currentTime)
      gain.gain.setValueAtTime(0.18, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.22)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.22)
    }
  } catch {
    // Ignore audio autoplay restrictions
  }
}

export function POSTerminalView() {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'

  const {
    isLoadingData,
    hasLoadedOnce,
    currentUser,
    branches,
    products,
    categories,
    fees,
    offers,
    serviceCategories,
    serviceItems,
    subServices,
    createInvoice,
    invoiceTemplate,
  } = useSaaSStore()

  // Resolve merchantId strictly from URL query param -> locked tab session -> currentUser.merchantId
  const targetMerchantId = React.useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = params.get('merchantId')?.trim()
    if (fromUrl) return fromUrl
    const fromLock = getLockedPosMerchantId()
    if (fromLock) return fromLock
    return currentUser.merchantId || null
  }, [currentUser.merchantId])

  // Standalone Merchant-Isolated Bootstrap State (ZERO fake placeholders before real data arrives)
  const [bootstrappedMerchant, setBootstrappedMerchant] = React.useState<Merchant | null>(null)
  const [scopedUsers, setScopedUsers] = React.useState<User[]>([])
  const [isBootstrapping, setIsBootstrapping] = React.useState(true)
  const [bootstrapError, setBootstrapError] = React.useState<
    'MISSING_ID' | 'NOT_FOUND' | 'NETWORK_ERROR' | null
  >(null)

  const [isReturnOpen, setIsReturnOpen] = React.useState(false)
  const [isOfflineQueueOpen, setIsOfflineQueueOpen] = React.useState(false)
  const {
    isOnline,
    isSyncing,
    pendingCount: pendingSyncCount,
  } = useOfflineSyncStore()

  // Boot the POS Offline Engine (monitors connectivity + auto-drains sync queue)
  React.useEffect(() => {
    initOfflineEngine()
  }, [])

  // Lock this browser tab permanently as a standalone POS terminal (no Back / URL escape to Portal)
  React.useEffect(() => {
    if (!targetMerchantId) return
    lockStandalonePosTab(targetMerchantId)

    const canonicalUrl = `/pos?merchantId=${encodeURIComponent(targetMerchantId)}`
    if (`${window.location.pathname}${window.location.search}` !== canonicalUrl) {
      window.history.replaceState({ posLocked: true }, '', canonicalUrl)
    }
    window.history.pushState({ posLocked: true }, '', canonicalUrl)

    const handlePopState = () => {
      window.history.pushState({ posLocked: true }, '', canonicalUrl)
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [targetMerchantId])

  // Held Orders (Supabase PostgreSQL when online + IndexedDB Offline Queue fallback)
  const [heldOrders, setHeldOrders] = React.useState<HeldOrder[]>([])

  // Merchant-isolated bootstrap (pulls ONLY this merchant's data & users from Supabase or IndexedDB offline cache)
  const bootstrapPos = React.useCallback(
    async (silent = false) => {
      if (!targetMerchantId) {
        setBootstrappedMerchant(null)
        setScopedUsers([])
        setBootstrapError('MISSING_ID')
        setIsBootstrapping(false)
        return
      }

      if (!silent) {
        setIsBootstrapping(true)
        setBootstrapError(null)
      }

      const hydrateFromOfflineCache = async (): Promise<boolean> => {
        const snap = await loadPosSnapshot()
        const cachedMerchant = snap?.merchants?.find((m) => m.id === targetMerchantId) || null
        if (!snap || !cachedMerchant) return false

        const cachedBranches = (snap.branches || []).filter((b) => b.merchantId === targetMerchantId)
        const cachedCategories = (snap.categories || []).filter((c) => c.merchantId === targetMerchantId)
        const cachedProducts = (snap.products || []).filter((p) => p.merchantId === targetMerchantId)
        const cachedUsers = (snap.users || []).filter(
          (u) =>
            u.merchantId === targetMerchantId &&
            u.status !== 'Inactive' &&
            (u.role === 'CASHIER' || u.role === 'MERCHANT_STAFF' || u.role === 'MERCHANT_MANAGER')
        )
        const cachedHeld = await loadOfflineHeldOrders(targetMerchantId)

        setBootstrappedMerchant(cachedMerchant)
        setScopedUsers(cachedUsers)
        setHeldOrders(cachedHeld)
        setBootstrapError(null)

        useSaaSStore.setState({
          merchants: [cachedMerchant],
          branches: cachedBranches,
          categories: cachedCategories,
          products: cachedProducts,
          users: cachedUsers,
          fees: snap.fees || [],
          offers: (snap.offers || []).filter((o) => o.merchantId === targetMerchantId),
          invoiceTemplate:
            snap.invoiceTemplate?.merchantId === targetMerchantId ? snap.invoiceTemplate : null,
          serviceCategories: snap.serviceCategories || [],
          serviceItems: snap.serviceItems || [],
          subServices: snap.subServices || [],
          isLoadingData: false,
          hasLoadedOnce: true,
        })
        return true
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const restored = await hydrateFromOfflineCache()
        if (!restored) {
          setBootstrapError('NETWORK_ERROR')
        }
        setIsBootstrapping(false)
        return
      }

      try {
        const data = await api.pos.bootstrap(targetMerchantId)
        const merchant = data.merchant
        const merchantUsers: User[] = (data.users || [])
          .filter(
            (u: User) =>
              u.merchantId === merchant.id &&
              u.status !== 'Inactive' &&
              (u.role === 'CASHIER' || u.role === 'MERCHANT_STAFF' || u.role === 'MERCHANT_MANAGER')
          )
          .map((u: User) => ({ ...u, pin: u.pin || '1234' }))

        const normalizedHeld: HeldOrder[] = Array.isArray(data.heldOrders) ? data.heldOrders : []

        setBootstrappedMerchant(merchant)
        setScopedUsers(merchantUsers)
        setHeldOrders(normalizedHeld)
        setBootstrapError(null)

        useSaaSStore.setState({
          merchants: [merchant],
          branches: data.branches || [],
          categories: data.categories || [],
          products: data.products || [],
          users: merchantUsers,
          fees: data.fees || [],
          offers: data.offers || [],
          invoiceTemplate: data.invoiceTemplate || null,
          serviceCategories: data.serviceCategories || [],
          serviceItems: data.serviceItems || [],
          subServices: data.subServices || [],
          isLoadingData: false,
          hasLoadedOnce: true,
        })

        // Persist clean merchant-scoped offline snapshot for zero-downtime offline operation
        savePosSnapshot({
          merchants: [merchant],
          branches: data.branches || [],
          categories: data.categories || [],
          products: data.products || [],
          users: merchantUsers,
          fees: data.fees || [],
          offers: data.offers || [],
          invoiceTemplate: data.invoiceTemplate || null,
          clients: data.clients || [],
          serviceCategories: data.serviceCategories || [],
          serviceItems: data.serviceItems || [],
          subServices: data.subServices || [],
        }).catch(() => {})
        saveOfflineHeldOrders(merchant.id, normalizedHeld).catch(() => {})
      } catch (err: any) {
        if (err?.status === 404) {
          setBootstrappedMerchant(null)
          setScopedUsers([])
          setBootstrapError('NOT_FOUND')
        } else if (isOfflineNetworkError(err)) {
          useOfflineSyncStore.getState().markOffline()
          const restored = await hydrateFromOfflineCache()
          if (!restored) {
            setBootstrapError('NETWORK_ERROR')
          }
        } else if (!silent) {
          setBootstrapError('NETWORK_ERROR')
        }
      } finally {
        setIsBootstrapping(false)
      }
    },
    [targetMerchantId]
  )

  // Initial load + periodic background sync strictly for this merchant
  React.useEffect(() => {
    bootstrapPos(false)
    registerOfflineSyncCallback(() => bootstrapPos(true))

    const silentSync = () => {
      bootstrapPos(true).catch(() => {})
    }

    const handleVisibility = () => {
      if (!document.hidden) silentSync()
    }

    window.addEventListener('focus', silentSync)
    document.addEventListener('visibilitychange', handleVisibility)

    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel('saas_inventory_sync')
      bc.onmessage = () => silentSync()
    } catch {}

    const timer = window.setInterval(() => {
      if (!document.hidden) silentSync()
    }, 10000)

    return () => {
      window.removeEventListener('focus', silentSync)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.clearInterval(timer)
      if (bc) bc.close()
    }
  }, [bootstrapPos])

  const activeMerchant: Merchant | null = bootstrappedMerchant
  const activeMerchantId = activeMerchant?.id || ''

  // Branches strictly for this merchant
  const storeBranches: Branch[] = React.useMemo(() => {
    if (!activeMerchantId) return []
    return branches.filter((b) => b.merchantId === activeMerchantId)
  }, [branches, activeMerchantId])

  // Active POS Session state
  const [activeBranch, setActiveBranch] = React.useState<Branch | null>(null)
  const [activeCashier, setActiveCashier] = React.useState<User | null>(null)
  const [cartItems, setCartItems] = React.useState<POSCartItem[]>([])
  const [isCheckoutOpen, setIsCheckoutOpen] = React.useState(false)
  const [isMobileCartOpen, setIsMobileCartOpen] = React.useState(false)
  const [isHeldOrdersOpen, setIsHeldOrdersOpen] = React.useState(false)
  const [isInvoiceSearchOpen, setIsInvoiceSearchOpen] = React.useState(false)
  const [catalogMode, setCatalogMode] = React.useState<'PRODUCTS' | 'SERVICES'>('PRODUCTS')
  const [searchQuery, setSearchQuery] = React.useState('')
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const searchSubmitRef = React.useRef<(() => void) | null>(null)

  // Dashboard-driven Offers & Fees scoped to this merchant
  const storeOffers = React.useMemo(() => {
    if (!activeMerchantId) return []
    return (offers || []).filter((o) => o.merchantId === activeMerchantId && o.isActive)
  }, [offers, activeMerchantId])

  const storeFees = React.useMemo(() => {
    if (!activeMerchantId) return []
    return (fees || []).filter(
      (f) => f.status === 'Active' && (!f.merchantId || f.merchantId === activeMerchantId)
    )
  }, [fees, activeMerchantId])

  // Single Source of Truth for ALL POS Calculations:
  // Per-item Dashboard Offers applied BEFORE tax -> Dashboard Fees & Taxes applied AT THE END
  const pricing = React.useMemo(
    () => calculatePosTotals(cartItems, storeOffers, storeFees, activeMerchant),
    [cartItems, storeOffers, storeFees, activeMerchant]
  )

  const refreshHeldOrders = React.useCallback(async () => {
    if (!activeMerchantId) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = await loadOfflineHeldOrders(activeMerchantId)
      setHeldOrders(cached)
      return
    }
    try {
      const list = await api.heldOrders.list(activeMerchantId)
      const normalized = Array.isArray(list) ? list : []
      setHeldOrders(normalized)
      saveOfflineHeldOrders(activeMerchantId, normalized).catch(() => {})
    } catch (err) {
      if (isOfflineNetworkError(err)) {
        const cached = await loadOfflineHeldOrders(activeMerchantId)
        setHeldOrders(cached)
      }
    }
  }, [activeMerchantId])

  React.useEffect(() => {
    if (activeMerchantId) {
      refreshHeldOrders()
    }
  }, [activeMerchantId, refreshHeldOrders, isOnline])

  // Categories strictly from Portal for this merchant (and branch or global)
  const storeCategories: Category[] = React.useMemo(() => {
    if (!activeMerchantId) return []
    return categories.filter((c) => {
      const matchMerchant = c.merchantId === activeMerchantId
      const matchBranch = !activeBranch || !c.branchId || c.branchId === activeBranch.id
      return matchMerchant && matchBranch
    })
  }, [categories, activeMerchantId, activeBranch])

  // Service Categories strictly from Portal (active, for this branch or global)
  const storeServiceCategories = React.useMemo(() => {
    return (serviceCategories || []).filter((c) => {
      const isActive = c.status !== 'Inactive'
      const matchBranch = !activeBranch || !c.branchId || c.branchId === activeBranch.id
      return isActive && matchBranch
    })
  }, [serviceCategories, activeBranch])

  // Sellable Services strictly from Portal (SubServices linked to active Services & ServiceCategories)
  const storeSellableServices: PosSellableService[] = React.useMemo(() => {
    const allowedCatIds = new Set(storeServiceCategories.map((c) => c.id))
    const serviceById = new Map((serviceItems || []).map((s) => [s.id, s]))
    const catById = new Map(storeServiceCategories.map((c) => [c.id, c]))

    const list: PosSellableService[] = []
    for (const sub of subServices || []) {
      if (sub.status === 'Inactive') continue
      const parent = serviceById.get(sub.serviceId)
      if (!parent || parent.status === 'Inactive') continue
      if (!allowedCatIds.has(parent.categoryId)) continue
      const cat = catById.get(parent.categoryId)
      const price = Number((sub as any).price ?? sub.additionalPrice ?? 0)
      list.push({
        id: sub.id,
        name: sub.name,
        parentServiceName: parent.name,
        categoryId: parent.categoryId,
        categoryName: cat?.name || '',
        price,
        description: sub.description,
      })
    }
    return list
  }, [subServices, serviceItems, storeServiceCategories])

  // Resolve locked branch when unlocked cashier is assigned to a specific branch
  const lockedBranchId = React.useMemo(() => {
    if (activeCashier?.branchId) return activeCashier.branchId
    return null
  }, [activeCashier?.branchId])

  // Sync active branch on load or when cashier branch assignment changes
  React.useEffect(() => {
    if (lockedBranchId) {
      const assigned =
        storeBranches.find((b) => b.id === lockedBranchId) ||
        branches.find((b) => b.id === lockedBranchId) ||
        null
      if (assigned && activeBranch?.id !== assigned.id) {
        setActiveBranch(assigned)
      }
      return
    }

    if (storeBranches.length > 0) {
      if (!activeBranch || !storeBranches.some((b) => b.id === activeBranch.id)) {
        setActiveBranch(storeBranches[0])
      }
    } else {
      setActiveBranch(null)
    }
  }, [lockedBranchId, storeBranches, branches, activeBranch])

  // Products strictly for this merchant and branch (NO fake default products!)
  const storeProducts: Product[] = React.useMemo(() => {
    if (!activeMerchantId) return []
    return products.filter((p) => {
      const matchMerchant = p.merchantId === activeMerchantId
      const pBranchId = (p as unknown as { branchId?: string }).branchId
      const matchBranch = !activeBranch || !pBranchId || pBranchId === activeBranch.id
      return matchMerchant && matchBranch
    })
  }, [products, activeMerchantId, activeBranch])

  // Keep cart items' product stock snapshots synced when warehouse inventory changes
  React.useEffect(() => {
    if (cartItems.length === 0) return
    setCartItems((prev) => {
      let changed = false
      const next = prev.map((item) => {
        if (item.product.id.startsWith('svc-')) return item
        const fresh = storeProducts.find((p) => p.id === item.product.id)
        if (fresh && fresh.stocks !== item.product.stocks) {
          changed = true
          return { ...item, product: fresh }
        }
        return item
      })
      return changed ? next : prev
    })
  }, [storeProducts, cartItems.length])

  // Cashiers & Staff STRICTLY for this merchant (ZERO fake fallback users!)
  const merchantStaff: User[] = React.useMemo(() => {
    if (!activeMerchantId) return []
    return scopedUsers.filter((u) => {
      const matchesMerchant = u.merchantId === activeMerchantId
      const isEligible =
        u.role === 'CASHIER' || u.role === 'MERCHANT_STAFF' || u.role === 'MERCHANT_MANAGER'
      return matchesMerchant && isEligible && u.status !== 'Inactive'
    })
  }, [scopedUsers, activeMerchantId])

  // Add product to cart (enforces live warehouse stock for real products)
  const handleAddToCart = React.useCallback(
    (product: Product) => {
      const isService = product.id.startsWith('svc-')
      if (!isService) {
        const latestProd = storeProducts.find((p) => p.id === product.id) || product
        const availableStock = Math.max(0, latestProd.stocks ?? 0)
        if (availableStock <= 0) {
          playBeep('error')
          toast.error(
            isAr
              ? `المنتج "${latestProd.name}" نفذ من المخزن (الكمية 0) ولا يمكن بيعه`
              : `"${latestProd.name}" is out of stock (0 available)`
          )
          return
        }

        const currentInCart = cartItems.find((i) => i.product.id === product.id)?.quantity || 0
        if (currentInCart >= availableStock) {
          playBeep('error')
          toast.error(
            isAr
              ? `الكمية المتاحة في المخزن من "${latestProd.name}" هي ${availableStock} فقط`
              : `Only ${availableStock} units of "${latestProd.name}" available in stock`
          )
          return
        }
      }

      playBeep('scan')
      setCartItems((prev) => {
        const existing = prev.find((i) => i.product.id === product.id)
        if (existing) {
          return prev.map((i) =>
            i.product.id === product.id
              ? {
                  ...i,
                  product,
                  quantity: i.quantity + 1,
                  total: (i.quantity + 1) * i.unitPrice,
                }
              : i
          )
        } else {
          return [
            ...prev,
            {
              product,
              quantity: 1,
              unitPrice: product.price,
              total: product.price,
            },
          ]
        }
      })
    },
    [storeProducts, cartItems, isAr]
  )

  const handleBarcodeNotFound = React.useCallback((code: string) => {
    playBeep('error')
    toast.error(
      isAr
        ? `الباركود "${code}" غير مسجل في قائمة المنتجات`
        : `Barcode "${code}" was not found in catalog`
    )
  }, [isAr])

  // Add service to cart as a clean sellable line item
  const handleAddServiceToCart = React.useCallback(
    (svc: PosSellableService) => {
      if (!activeMerchantId) return
      const syntheticProduct: Product = {
        id: `svc-${svc.id}`,
        merchantId: activeMerchantId,
        name: svc.name,
        barcode: 'SRV',
        price: svc.price,
        status: 'Active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      handleAddToCart(syntheticProduct)
    },
    [activeMerchantId, handleAddToCart]
  )

  // Update quantity (enforces live warehouse stock ceiling)
  const handleUpdateQuantity = (productId: string, delta: number) => {
    if (delta > 0 && !productId.startsWith('svc-')) {
      const latestProd = storeProducts.find((p) => p.id === productId)
      const existingItem = cartItems.find((i) => i.product.id === productId)
      if (latestProd && existingItem) {
        const availableStock = Math.max(0, latestProd.stocks ?? 0)
        if (existingItem.quantity + delta > availableStock) {
          playBeep('error')
          toast.error(
            isAr
              ? `الكمية المتاحة في المخزن من "${latestProd.name}" هي ${availableStock} فقط`
              : `Only ${availableStock} units of "${latestProd.name}" available in stock`
          )
          return
        }
      }
    }

    setCartItems((prev) => {
      return prev
        .map((item) => {
          if (item.product.id === productId) {
            const nextQty = item.quantity + delta
            if (nextQty <= 0) return null
            return {
              ...item,
              quantity: nextQty,
              total: nextQty * item.unitPrice,
            }
          }
          return item
        })
        .filter(Boolean) as POSCartItem[]
    })
  }

  // Update item note during sale
  const handleUpdateItemNote = (productId: string, note: string) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, note: note.trim() || undefined }
          : item
      )
    )
  }

  // Remove item
  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((i) => i.product.id !== productId))
  }

  // Clear cart
  const handleClearCart = () => {
    setCartItems([])
  }

  // Helper: create held order online OR queue offline cleanly
  const createHeldOrderSafe = async (payload: {
    merchantId: string
    branchId: string | null
    label: string
    cashierName: string
    items: POSCartItem[]
    discountPercent: number
    total: number
  }): Promise<HeldOrder> => {
    const createOfflineHeld = async (): Promise<HeldOrder> => {
      const clientOpId = generateClientOpId()
      const offlineId = `off-hold-${clientOpId}`
      const now = new Date().toISOString()
      const localOrder: HeldOrder = {
        id: offlineId,
        label: payload.label,
        createdAt: now,
        cashierName: payload.cashierName,
        items: payload.items,
        discountPercent: payload.discountPercent,
        total: payload.total,
      }
      await enqueueOfflineOp({
        clientOpId,
        type: 'CREATE_HELD_ORDER',
        merchantId: payload.merchantId,
        branchId: payload.branchId,
        createdAt: now,
        status: 'PENDING',
        retryCount: 0,
        offlineHeldId: offlineId,
        label: payload.label,
        payload,
      })
      useOfflineSyncStore.getState().markOffline()
      await useOfflineSyncStore.getState().refreshQueue()
      return localOrder
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return createOfflineHeld()
    }
    try {
      return await api.heldOrders.create(payload)
    } catch (err) {
      if (isOfflineNetworkError(err)) {
        return createOfflineHeld()
      }
      throw err
    }
  }

  // Helper: delete held order online OR cancel/queue offline cleanly
  const deleteHeldOrderSafe = async (orderId: string, merchantId: string) => {
    const deleteOffline = async () => {
      // If this held order was created offline and hasn't synced yet, cancel its pending CREATE op cleanly!
      if (orderId.startsWith('off-hold-')) {
        await cancelPendingOfflineHeldCreate(orderId)
        return
      }
      await enqueueOfflineOp({
        clientOpId: generateClientOpId(),
        type: 'DELETE_HELD_ORDER',
        merchantId,
        createdAt: new Date().toISOString(),
        status: 'PENDING',
        retryCount: 0,
        targetId: orderId,
        payload: { id: orderId },
      })
      useOfflineSyncStore.getState().markOffline()
      await useOfflineSyncStore.getState().refreshQueue()
    }

    if (orderId.startsWith('off-hold-') || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      await deleteOffline()
      return
    }
    try {
      await api.heldOrders.delete(orderId)
    } catch (err) {
      if (isOfflineNetworkError(err)) {
        await deleteOffline()
        return
      }
      throw err
    }
  }

  // Hold current order (Supabase online / IndexedDB queue offline)
  const handleHoldOrder = async (customLabel?: string) => {
    if (!activeMerchantId || cartItems.length === 0) return
    const total = pricing.grandTotal

    const orderNum = heldOrders.length + 1
    const label =
      customLabel ||
      (isAr ? `طلب معلق #${orderNum}` : `Held Order #${orderNum}`)

    try {
      const saved = await createHeldOrderSafe({
        merchantId: activeMerchantId,
        branchId: activeBranch?.id || null,
        label,
        cashierName: activeCashier?.name || (isAr ? 'الكاشير' : 'Cashier'),
        items: cartItems,
        discountPercent: 0,
        total,
      })
      const next = [saved, ...heldOrders]
      setHeldOrders(next)
      saveOfflineHeldOrders(activeMerchantId, next).catch(() => {})
      setCartItems([])
      playBeep('scan')
      toast.success(
        isAr ? `تم تعليق الفاتورة "${label}" بنجاح` : `Order "${label}" placed on hold`
      )
    } catch (err: any) {
      toast.error(err?.message || (isAr ? 'تعذر حفظ الفاتورة المعلقة' : 'Failed to save held order'))
    }
  }

  // Resume a held order into active cart
  const handleResumeHeldOrder = async (order: HeldOrder) => {
    if (!activeMerchantId) return
    try {
      await deleteHeldOrderSafe(order.id, activeMerchantId)
      let nextHeld = heldOrders.filter((o) => o.id !== order.id)

      // If cashier currently has items in cart, automatically park them so zero work is lost
      if (cartItems.length > 0) {
        const autoParked = await createHeldOrderSafe({
          merchantId: activeMerchantId,
          branchId: activeBranch?.id || null,
          label: isAr ? `طلب معلق تلقائياً` : `Auto-Held Order`,
          cashierName: activeCashier?.name || (isAr ? 'الكاشير' : 'Cashier'),
          items: cartItems,
          discountPercent: 0,
          total: pricing.grandTotal,
        })
        nextHeld = [autoParked, ...nextHeld]
      }

      // Re-hydrate latest product stocks & prices for resumed items
      const hydratedItems = order.items.map((item) => {
        if (item.product.id.startsWith('svc-')) return item
        const fresh = storeProducts.find((p) => p.id === item.product.id)
        return fresh ? { ...item, product: fresh, unitPrice: fresh.price, total: fresh.price * item.quantity } : item
      })

      setHeldOrders(nextHeld)
      saveOfflineHeldOrders(activeMerchantId, nextHeld).catch(() => {})
      setCartItems(hydratedItems)
      playBeep('scan')
      toast.success(
        isAr
          ? `تم استرجاع "${order.label}" إلى السلة`
          : `Resumed "${order.label}" into cart`
      )
    } catch (err: any) {
      toast.error(err?.message || (isAr ? 'تعذر استرجاع الطلب المعلق' : 'Failed to resume held order'))
    }
  }

  // Delete a held order
  const handleDeleteHeldOrder = async (orderId: string) => {
    if (!activeMerchantId) return
    const target = heldOrders.find((o) => o.id === orderId)
    try {
      await deleteHeldOrderSafe(orderId, activeMerchantId)
      const next = heldOrders.filter((o) => o.id !== orderId)
      setHeldOrders(next)
      saveOfflineHeldOrders(activeMerchantId, next).catch(() => {})
      if (target) {
        toast.info(isAr ? `تم حذف "${target.label}"` : `Deleted "${target.label}"`)
      }
    } catch (err: any) {
      toast.error(err?.message || (isAr ? 'تعذر حذف الطلب المعلق' : 'Failed to delete held order'))
    }
  }

  // Complete Sale & Create Invoice
  const handleCompleteSale = async (
    paymentMethod: PaymentMethod,
    _amountPaid: number,
    referenceNumber?: string,
    customer?: { name?: string; phone?: string }
  ): Promise<Invoice | null> => {
    if (!activeMerchant || !activeCashier) return null

    // Verify stock availability right before issuing invoice
    for (const item of cartItems) {
      if (item.product.id.startsWith('svc-')) continue
      const latestProd = storeProducts.find((p) => p.id === item.product.id) || item.product
      const available = Math.max(0, latestProd.stocks ?? 0)
      if (available <= 0) {
        playBeep('error')
        toast.error(
          isAr
            ? `المنتج "${latestProd.name}" نفذ من المخزن (الكمية 0) ولا يمكن إتمام البيع`
            : `"${latestProd.name}" is out of stock (0 available)`
        )
        return null
      }
      if (item.quantity > available) {
        playBeep('error')
        toast.error(
          isAr
            ? `الكمية المطلوبة من "${latestProd.name}" (${item.quantity}) أكبر من المتاح بالمخزن (${available})`
            : `Requested qty of "${latestProd.name}" (${item.quantity}) exceeds stock (${available})`
        )
        return null
      }
    }

    const {
      grossSubtotal: subtotal,
      discountTotal,
      taxTotal,
      feesTotal,
      grandTotal,
      feeBreakdowns,
      items: pricedItems,
    } = pricing

    const itemDiscounts: Record<string, ItemDiscountMeta> = {}

    const invItems = pricedItems.map((priced, idx) => {
      const i = priced.item
      const displayName = i.note?.trim()
        ? `${i.product.name} (${i.note.trim()})`
        : i.product.name

      if (priced.activeOffer && priced.lineDiscountTotal > 0) {
        const meta: ItemDiscountMeta = {
          originalUnitPrice: priced.originalUnitPrice,
          discountedUnitPrice: priced.discountedUnitPrice,
          discountPerUnit: priced.discountPerUnit,
          lineDiscountTotal: priced.lineDiscountTotal,
          offerId: priced.activeOffer.id,
          offerTitle: priced.activeOffer.title,
          discountType: priced.activeOffer.discountType,
          discountValue: priced.activeOffer.discountValue,
        }
        itemDiscounts[String(idx)] = meta
        if (!i.product.id.startsWith('svc-')) {
          itemDiscounts[i.product.id] = meta
        }
      }

      return {
        productId: i.product.id.startsWith('svc-') ? null : i.product.id,
        productName: displayName,
        name: displayName,
        barcode: i.product.barcode || '',
        quantity: i.quantity,
        unitPrice: priced.discountedUnitPrice,
        total: priced.netLineTotal,
        totalPrice: priced.netLineTotal,
      }
    })

    const hasMeta = feeBreakdowns.length > 0 || Object.keys(itemDiscounts).length > 0
    const appliedFeesPayload = hasMeta
      ? { fees: feeBreakdowns, itemDiscounts }
      : undefined

    const trimmedRef = referenceNumber?.trim()
    const formattedNotes = trimmedRef
      ? trimmedRef.startsWith('Split (')
        ? trimmedRef
        : `Ref: ${trimmedRef}`
      : undefined

    try {
      const cleanCustomerName = customer?.name?.trim()
      const cleanCustomerPhone = customer?.phone?.trim()
      const inv = await createInvoice({
        merchantId: activeMerchant.id,
        branchId: activeBranch?.id,
        cashierId: activeCashier.id,
        customerName: cleanCustomerName || 'عميل نقدي (Walk-in)',
        customerPhone: cleanCustomerPhone || undefined,
        items: invItems,
        subtotal,
        discountTotal,
        taxTotal,
        feesTotal,
        grandTotal,
        appliedFees: appliedFeesPayload,
        status: 'PAID',
        paymentMethod,
        notes: formattedNotes,
      })

      const isOfflineInv = inv.id.startsWith('off-inv-')
      if (!isOfflineInv) {
        bootstrapPos(true).catch(() => {})
      }
      try {
        const bc = new BroadcastChannel('pos_receipt_sync')
        bc.postMessage({
          type: 'UPDATE_INVOICE',
          merchantId: activeMerchant.id,
          branchId: activeBranch?.id,
          invoice: inv,
        })
        bc.close()
      } catch {}
      toast.success(
        isOfflineInv
          ? isAr
            ? `تم حفظ الفاتورة أوفلاين (${inv.invoiceNumber}) — ستتزامن تلقائياً عند عودة الإنترنت ✓`
            : `Invoice saved offline (${inv.invoiceNumber}) — will auto-sync when online ✓`
          : isAr
            ? `تم استخراج الفاتورة رقم ${inv.invoiceNumber} بنجاح!`
            : `Invoice #${inv.invoiceNumber} issued successfully!`
      )
      return inv
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'فشل تسجيل الفاتورة' : 'Failed to issue invoice'))
      return null
    }
  }

  // Full-screen clean loading screen while merchant & staff data load (NEVER show fake store/users!)
  if (isBootstrapping && !activeMerchant) {
    return (
      <div
        dir={dir}
        className='min-h-[100dvh] w-full bg-[#f5f7f5] dark:bg-[#131314] text-[#101410] dark:text-neutral-100 flex flex-col items-center justify-center p-6 select-none font-sans gap-4'
      >
        <div className='size-16 rounded-2xl bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 shadow-sm flex items-center justify-center'>
          <Loader2 className='size-8 animate-spin text-[#00d632]' />
        </div>
        <div className='text-center space-y-1'>
          <h1 className='text-lg font-black tracking-tight'>
            {isAr ? 'جاري تحميل نقطة البيع...' : 'Loading POS Terminal...'}
          </h1>
          <p className='text-xs text-[#7a827b] dark:text-neutral-400'>
            {isAr
              ? 'جاري تجهيز بيانات المتجر وحسابات الكاشير'
              : 'Preparing store data and cashier accounts'}
          </p>
        </div>
      </div>
    )
  }

  // Invalid / missing merchant link or unreachable server without offline cache (no portal redirect!)
  if (!activeMerchant) {
    const isNetworkErr = bootstrapError === 'NETWORK_ERROR'
    return (
      <div
        dir={dir}
        className='min-h-[100dvh] w-full bg-[#f5f7f5] dark:bg-[#131314] text-[#101410] dark:text-neutral-100 flex flex-col items-center justify-center p-6 select-none font-sans'
      >
        <div className='max-w-md w-full p-8 bg-white dark:bg-[#1E1F20] border border-[#e8ece8] dark:border-neutral-800 rounded-[24px] shadow-sm flex flex-col items-center text-center gap-4'>
          <div className='size-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center'>
            <ShieldAlert className='size-7' />
          </div>
          <div className='space-y-1.5'>
            <h1 className='text-lg font-black'>
              {isNetworkErr
                ? isAr
                  ? 'تعذر الاتصال بالخادم'
                  : 'Unable to Reach Server'
                : isAr
                  ? 'رابط نقطة البيع غير صالح'
                  : 'Invalid POS Terminal Link'}
            </h1>
            <p className='text-xs sm:text-sm text-[#7a827b] dark:text-neutral-400 leading-relaxed'>
              {isNetworkErr
                ? isAr
                  ? 'تحقق من اتصالك بالإنترنت ثم أعد المحاولة لتحميل بيانات المتجر.'
                  : 'Please check your connection and try again to load store data.'
                : isAr
                  ? 'يرجى فتح نقطة البيع باستخدام الرابط المخصص لمتجرك من لوحة التحكم.'
                  : 'Please open POS using your store-specific link from your portal.'}
            </p>
          </div>
          {targetMerchantId && (
            <Button
              type='button'
              onClick={() => bootstrapPos(false)}
              className='rounded-xl bg-[#00d632] hover:bg-[#00c42e] text-black font-black gap-2 cursor-pointer'
            >
              <RefreshCw className='size-4' />
              <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
            </Button>
          )}
        </div>
      </div>
    )
  }

  // If cashier session is locked, show PIN Unlock Screen (strictly standalone, no Portal exit)
  if (!activeCashier) {
    return (
      <div className='min-h-[100dvh] flex flex-col'>
        <DemoModeBanner compact />
        <div className='flex-1 flex flex-col'>
          <PosPinScreen
            merchant={activeMerchant}
            cashiers={merchantStaff}
            branches={storeBranches}
            defaultCashierId={merchantStaff[0]?.id}
            onUnlock={async (cashier, enteredPin) => {
          let verifiedUser: User = cashier

          if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
            try {
              const res = await api.pos.pinLogin({
                merchantId: activeMerchant.id,
                userId: cashier.id,
                pin: enteredPin,
              })
              if (res?.token) {
                window.sessionStorage.setItem('pos_auth_token', res.token)
              }
              if (res?.user) {
                verifiedUser = res.user
              }
            } catch (err: any) {
              if (isOfflineNetworkError(err)) {
                useOfflineSyncStore.getState().markOffline()
                const expectedPin = (cashier.pin || '1234').trim()
                if (enteredPin.trim() !== expectedPin) {
                  throw new Error(
                    isAr ? 'رمز PIN غير صحيح، حاول مرة أخرى' : 'Incorrect PIN, please try again'
                  )
                }
              } else {
                throw new Error(
                  err?.message ||
                    (isAr ? 'رمز PIN غير صحيح، حاول مرة أخرى' : 'Incorrect PIN, please try again')
                )
              }
            }
          } else {
            const expectedPin = (cashier.pin || '1234').trim()
            if (enteredPin.trim() !== expectedPin) {
              throw new Error(
                isAr ? 'رمز PIN غير صحيح، حاول مرة أخرى' : 'Incorrect PIN, please try again'
              )
            }
          }

          playBeep('success')
          useSaaSStore.setState({ currentUser: verifiedUser })
          setActiveCashier(verifiedUser)
          if (verifiedUser.branchId) {
            const assigned =
              storeBranches.find((b) => b.id === verifiedUser.branchId) ||
              branches.find((b) => b.id === verifiedUser.branchId) ||
              null
            if (assigned) setActiveBranch(assigned)
          }
          toast.success(
            isAr
              ? `مرحباً بك ${verifiedUser.name}! تم فتح نقطة البيع`
              : `Welcome ${verifiedUser.name}! POS Terminal unlocked`
          )
        }}
          />
        </div>
      </div>
    )
  }

  // Active POS Terminal Workspace
  const mobileCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  const mobileGrandTotal = pricing.grandTotal

  return (
    <div className='min-h-[100dvh] lg:h-screen w-full flex flex-col overflow-x-hidden lg:overflow-hidden'>
      <DemoModeBanner compact />
      <div
        dir={dir}
        className='flex-1 min-h-0 w-full bg-[#f5f7f5] dark:bg-[#131314] text-[#101410] dark:text-neutral-100 select-none font-sans flex flex-col p-2.5 sm:p-4 pb-24 lg:pb-4 gap-3 sm:gap-3.5 overflow-x-hidden lg:overflow-hidden transition-colors'
      >
      {/* ── POS Top Header ── */}
      <div className='shrink-0'>
        <PosHeader
          merchant={activeMerchant}
          branch={activeBranch}
          branches={storeBranches}
          isBranchLocked={Boolean(lockedBranchId)}
          cashier={activeCashier}
          catalogMode={catalogMode}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={() => searchSubmitRef.current?.()}
          searchInputRef={searchInputRef}
          heldOrdersCount={heldOrders.length}
          onOpenHeldOrders={() => setIsHeldOrdersOpen(true)}
          onOpenInvoiceSearch={() => setIsInvoiceSearchOpen(true)}
          isOnline={isOnline}
          isSyncing={isSyncing}
          pendingSyncCount={pendingSyncCount}
          onOpenOfflineQueue={() => setIsOfflineQueueOpen(true)}
          onSelectBranch={(b) => setActiveBranch(b)}
          onOpenReturns={() => setIsReturnOpen(true)}
          onLockTerminal={() => {
            try {
              window.sessionStorage.removeItem('pos_auth_token')
            } catch {}
            setActiveCashier(null)
            toast.info(isAr ? 'تم قفل شاشة الكاشير' : 'Cashier terminal locked')
          }}
        />
      </div>

      {/* ── Main POS Workspace: Catalog (Left) + Cart (Right) — Full height with independent scroll ── */}
      <div className='flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-4 items-stretch'>
        <PosCatalog
          products={storeProducts}
          categories={storeCategories}
          offers={storeOffers}
          serviceCategories={storeServiceCategories}
          services={storeSellableServices}
          cartItems={cartItems}
          catalogMode={catalogMode}
          onCatalogModeChange={setCatalogMode}
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchInputRef={searchInputRef}
          searchSubmitRef={searchSubmitRef}
          onAddToCart={handleAddToCart}
          onAddServiceToCart={handleAddServiceToCart}
          onBarcodeNotFound={handleBarcodeNotFound}
          isLoading={isLoadingData && !hasLoadedOnce}
          isScannerPaused={
            isCheckoutOpen ||
            isReturnOpen ||
            isHeldOrdersOpen ||
            isInvoiceSearchOpen ||
            isOfflineQueueOpen
          }
        />

        <div className='hidden lg:flex h-full min-h-0'>
          <PosCart
            cartItems={cartItems}
            pricing={pricing}
            onUpdateQuantity={handleUpdateQuantity}
            onUpdateItemNote={handleUpdateItemNote}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onHoldOrder={handleHoldOrder}
            onOpenCheckout={() => setIsCheckoutOpen(true)}
          />
        </div>
      </div>

      {/* ── Mobile Sticky Bottom Cart & Checkout Bar (< lg) ── */}
      <div
        dir={dir}
        className='lg:hidden fixed bottom-0 inset-x-0 z-40 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-[#1E1F20]/95 backdrop-blur-md border-t border-[#e8ece8] dark:border-neutral-800 shadow-[0_-8px_28px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)]'
      >
        <div className='flex items-center gap-2.5 max-w-2xl mx-auto'>
          {/* Open Cart Sheet Button */}
          <button
            type='button'
            onClick={() => setIsMobileCartOpen(true)}
            className='flex-1 h-12 px-3.5 rounded-[14px] bg-[#f2f5f2] dark:bg-[#282A2C] border border-[#e8ece8] dark:border-neutral-700 flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer min-w-0'
          >
            <div className='flex items-center gap-2 min-w-0'>
              <div className='relative size-8 rounded-xl bg-[#101410] dark:bg-white text-white dark:text-black flex items-center justify-center shrink-0'>
                <ShoppingBag className='size-4' />
                {mobileCartCount > 0 && (
                  <span className='absolute -top-1.5 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00d632] text-black font-mono text-[10px] font-black flex items-center justify-center'>
                    {mobileCartCount}
                  </span>
                )}
              </div>
              <div className='text-start min-w-0 leading-tight'>
                <span className='block text-[11px] font-bold text-[#7a827b] dark:text-neutral-400 truncate'>
                  {isAr ? 'السلة' : 'Cart'} ({mobileCartCount})
                </span>
                <span dir='ltr' className='block font-mono text-sm font-black text-[#101410] dark:text-white truncate'>
                  E£ {mobileGrandTotal.toFixed(2)}
                </span>
              </div>
            </div>
            <ChevronUp className='size-4 text-[#7a827b] dark:text-neutral-400 shrink-0' />
          </button>

          {/* Direct Pay / Checkout Button */}
          <button
            type='button'
            disabled={cartItems.length === 0}
            onClick={() => setIsCheckoutOpen(true)}
            className='h-12 px-5 rounded-[14px] bg-[#00d632] hover:bg-[#00c42e] text-black font-black text-sm shadow-sm disabled:opacity-40 active:scale-[0.98] transition-all cursor-pointer shrink-0'
          >
            {isAr ? 'دفع' : 'Pay'}
          </button>
        </div>
      </div>

      {/* ── Mobile Full Cart Bottom Sheet (< lg) ── */}
      <Sheet open={isMobileCartOpen} onOpenChange={setIsMobileCartOpen}>
        <SheetContent
          side='bottom'
          className='lg:hidden h-[86dvh] p-0 rounded-t-[26px] border-t border-[#e8ece8] dark:border-neutral-800 bg-white dark:bg-[#1E1F20] overflow-hidden flex flex-col'
        >
          <SheetTitle className='sr-only'>{isAr ? 'سلة المشتريات' : 'POS Cart'}</SheetTitle>
          <div className='w-10 h-1.5 rounded-full bg-neutral-300 dark:bg-neutral-700 mx-auto my-2.5 shrink-0' />
          <div className='flex-1 min-h-0 px-2 pb-2'>
            <PosCart
              cartItems={cartItems}
              pricing={pricing}
              onUpdateQuantity={handleUpdateQuantity}
              onUpdateItemNote={handleUpdateItemNote}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onHoldOrder={(lbl) => {
                handleHoldOrder(lbl)
                setIsMobileCartOpen(false)
              }}
              onOpenCheckout={() => {
                setIsMobileCartOpen(false)
                setIsCheckoutOpen(true)
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Checkout & Thermal Receipt Modal ── */}
      <PosCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        merchant={activeMerchant}
        branch={activeBranch}
        cashier={activeCashier}
        cartItems={cartItems}
        pricing={pricing}
        template={invoiceTemplate}
        onCompleteSale={handleCompleteSale}
        onNewOrder={() => {
          setCartItems([])
          try {
            const bc = new BroadcastChannel('pos_receipt_sync')
            bc.postMessage({
              type: 'CLEAR_INVOICE',
              merchantId: activeMerchant?.id,
              branchId: activeBranch?.id,
            })
            bc.close()
          } catch {}
        }}
      />

      {/* ── Held Orders Modal (Recall / Delete) ── */}
      <PosHeldOrdersModal
        isOpen={isHeldOrdersOpen}
        onClose={() => setIsHeldOrdersOpen(false)}
        heldOrders={heldOrders}
        onResumeOrder={handleResumeHeldOrder}
        onDeleteOrder={handleDeleteHeldOrder}
      />

      {/* ── Invoice Lookup / Search & Reprint Modal ── */}
      <PosInvoiceSearchModal
        isOpen={isInvoiceSearchOpen}
        onClose={() => setIsInvoiceSearchOpen(false)}
        merchant={activeMerchant}
        branch={activeBranch}
        cashier={activeCashier}
        template={invoiceTemplate}
      />

      {/* ── Full / Partial Invoice Return Modal ── */}
      <PosReturnModal
        isOpen={isReturnOpen}
        onClose={() => setIsReturnOpen(false)}
        merchantId={activeMerchant.id}
        branchId={activeBranch?.id || null}
        onReturnComplete={() => {
          bootstrapPos(true).catch(() => {})
        }}
      />

      {/* ── Offline Mode & Sync Queue Modal ── */}
      <PosOfflineQueueModal
        isOpen={isOfflineQueueOpen}
        onClose={() => setIsOfflineQueueOpen(false)}
      />
      </div>
    </div>
  )
}
