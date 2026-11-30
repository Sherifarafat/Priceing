import * as React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useSaaSStore } from '@/lib/saas-store'
import { api } from '@/lib/api-client'
import { useDirection } from '@/context/direction-provider'
import { PosPinScreen } from './components/pos-pin-screen'
import { PosHeader } from './components/pos-header'
import { PosCatalog, type PosSellableService } from './components/pos-catalog'
import { PosCart } from './components/pos-cart'
import { PosCheckoutModal } from './components/pos-checkout-modal'
import { PosReturnModal } from './components/pos-return-modal'
import { PosHeldOrdersModal } from './components/pos-held-orders-modal'
import { PosInvoiceSearchModal } from './components/pos-invoice-search-modal'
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
  const navigate = useNavigate()
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const searchParams = new URLSearchParams(window.location.search)
  const urlMerchantId = searchParams.get('merchantId')

  const {
    currentUser,
    merchants,
    branches,
    products,
    categories,
    serviceCategories,
    serviceItems,
    subServices,
    users,
    createInvoice,
    invoiceTemplate,
    fetchInvoiceTemplate,
    fetchFromBackend,
  } = useSaaSStore()

  // Always pull fresh products, stocks, categories, and branches from SQLite on mount,
  // tab focus/visibility, cross-tab warehouse updates (BroadcastChannel), and periodically
  React.useEffect(() => {
    const syncNow = () => {
      fetchFromBackend().catch(() => {})
    }

    syncNow()

    const handleVisibility = () => {
      if (!document.hidden) syncNow()
    }

    window.addEventListener('focus', syncNow)
    document.addEventListener('visibilitychange', handleVisibility)

    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel('saas_inventory_sync')
      bc.onmessage = () => syncNow()
    } catch {}

    const timer = window.setInterval(() => {
      if (!document.hidden) syncNow()
    }, 10000)

    return () => {
      window.removeEventListener('focus', syncNow)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.clearInterval(timer)
      if (bc) bc.close()
    }
  }, [fetchFromBackend])

  const [isReturnOpen, setIsReturnOpen] = React.useState(false)

  // Fallback merchant descriptor ONLY if no merchant exists in system
  const defaultMerchant: Merchant = React.useMemo(
    () => ({
      id: 'merchant-pos-demo',
      name: 'متجر التجزئة العام (Finro POS)',
      email: 'pos@finro.com',
      phone: '+201000000000',
      address: 'القاهرة، مصر',
      merchantTypeId: 'type-1',
      currencyId: 'curr-egp',
      typeId: 'type-1',
      status: 'Active',
      currency: 'EGP',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    []
  )

  // Resolve target merchant
  const resolvedMerchantId =
    urlMerchantId ||
    currentUser.merchantId ||
    (merchants.length > 0 ? merchants[0].id : null)

  const activeMerchant: Merchant =
    merchants.find((m) => m.id === resolvedMerchantId) ||
    merchants[0] ||
    defaultMerchant

  // Branches strictly for this merchant
  const storeBranches: Branch[] = React.useMemo(() => {
    return branches.filter((b) => b.merchantId === activeMerchant.id)
  }, [branches, activeMerchant])

  // Active POS Session state
  const [activeBranch, setActiveBranch] = React.useState<Branch | null>(null)
  const [activeCashier, setActiveCashier] = React.useState<User | null>(null)
  const [cartItems, setCartItems] = React.useState<POSCartItem[]>([])
  const [discountPercent, setDiscountPercent] = React.useState<number>(0)
  const [isCheckoutOpen, setIsCheckoutOpen] = React.useState(false)
  const [isHeldOrdersOpen, setIsHeldOrdersOpen] = React.useState(false)
  const [isInvoiceSearchOpen, setIsInvoiceSearchOpen] = React.useState(false)
  const [catalogMode, setCatalogMode] = React.useState<'PRODUCTS' | 'SERVICES'>('PRODUCTS')
  const [searchQuery, setSearchQuery] = React.useState('')
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const searchSubmitRef = React.useRef<(() => void) | null>(null)

  // Held Orders (persisted strictly in Supabase PostgreSQL)
  const [heldOrders, setHeldOrders] = React.useState<HeldOrder[]>([])

  const refreshHeldOrders = React.useCallback(async () => {
    if (!activeMerchant?.id) return
    try {
      const list = await api.heldOrders.list(activeMerchant.id)
      setHeldOrders(Array.isArray(list) ? list : [])
    } catch {
      // Keep current state on transient network hiccup
    }
  }, [activeMerchant?.id])

  React.useEffect(() => {
    refreshHeldOrders()
  }, [refreshHeldOrders])

  // Categories strictly from Portal for this merchant (and branch or global)
  const storeCategories: Category[] = React.useMemo(() => {
    return categories.filter((c) => {
      const matchMerchant = c.merchantId === activeMerchant.id
      const matchBranch = !activeBranch || !c.branchId || c.branchId === activeBranch.id
      return matchMerchant && matchBranch
    })
  }, [categories, activeMerchant, activeBranch])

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

  // Resolve locked branch when logged-in user or unlocked cashier is assigned to a specific branch
  const lockedBranchId = React.useMemo(() => {
    if (activeCashier?.branchId) return activeCashier.branchId
    if (
      currentUser.role !== 'SUPER_ADMIN' &&
      currentUser.role !== 'MERCHANT_MANAGER' &&
      currentUser.branchId
    ) {
      return currentUser.branchId
    }
    return null
  }, [activeCashier?.branchId, currentUser.role, currentUser.branchId])

  // Sync active branch on load or when cashier/user branch assignment changes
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

  // Fetch merchant invoice template on load
  React.useEffect(() => {
    if (activeMerchant?.id) {
      fetchInvoiceTemplate(activeMerchant.id).catch(() => {})
    }
  }, [activeMerchant?.id, fetchInvoiceTemplate])

  // Products strictly for this merchant and branch (NO fake default products!)
  const storeProducts: Product[] = React.useMemo(() => {
    return products.filter((p) => {
      const matchMerchant = p.merchantId === activeMerchant.id
      const pBranchId = (p as unknown as { branchId?: string }).branchId
      const matchBranch = !activeBranch || !pBranchId || pBranchId === activeBranch.id
      return matchMerchant && matchBranch
    })
  }, [products, activeMerchant, activeBranch])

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

  // Cashiers & Staff strictly for this merchant
  const merchantStaff: User[] = React.useMemo(() => {
    const staffList = users
      .filter((u) => {
        const matchesMerchant = !u.merchantId || u.merchantId === activeMerchant.id
        const isEligible =
          u.role === 'CASHIER' || u.role === 'MERCHANT_STAFF' || u.role === 'MERCHANT_MANAGER'
        return matchesMerchant && isEligible && u.status !== 'Inactive'
      })
      .map((u) => ({
        ...u,
        pin: u.pin || '1234',
      }))

    if (staffList.length > 0) return staffList

    return [
      {
        id: `cashier-1-${activeMerchant.id}`,
        name: 'الكاشير 1 (محمد أحمد)',
        email: `cashier1@finropos.com`,
        username: 'cashier1',
        role: 'CASHIER' as const,
        merchantId: activeMerchant.id,
        status: 'Active' as const,
        pin: '1234',
        createdAt: new Date().toISOString(),
      },
      {
        id: `cashier-2-${activeMerchant.id}`,
        name: 'الكاشير 2 (سارة محمود)',
        email: `cashier2@finropos.com`,
        username: 'cashier2',
        role: 'CASHIER' as const,
        merchantId: activeMerchant.id,
        status: 'Active' as const,
        pin: '1234',
        createdAt: new Date().toISOString(),
      },
    ]
  }, [users, activeMerchant])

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
      const syntheticProduct: Product = {
        id: `svc-${svc.id}`,
        merchantId: activeMerchant.id,
        name: svc.name,
        barcode: 'SRV',
        price: svc.price,
        status: 'Active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      handleAddToCart(syntheticProduct)
    },
    [activeMerchant.id, handleAddToCart]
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
    setDiscountPercent(0)
  }

  // Hold current order (saved to Supabase)
  const handleHoldOrder = async (customLabel?: string) => {
    if (cartItems.length === 0) return
    const subtotal = cartItems.reduce((acc, item) => acc + item.total, 0)
    const discountAmount = subtotal * (discountPercent / 100)
    const taxable = Math.max(0, subtotal - discountAmount)
    const total = taxable * 1.14

    const orderNum = heldOrders.length + 1
    const label =
      customLabel ||
      (isAr ? `طلب معلق #${orderNum}` : `Held Order #${orderNum}`)

    try {
      const saved = await api.heldOrders.create({
        merchantId: activeMerchant.id,
        branchId: activeBranch?.id || null,
        label,
        cashierName: activeCashier?.name || (isAr ? 'الكاشير' : 'Cashier'),
        items: cartItems,
        discountPercent,
        total,
      })
      setHeldOrders((prev) => [saved, ...prev])
      setCartItems([])
      setDiscountPercent(0)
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
    try {
      // Remove resumed order from Supabase
      await api.heldOrders.delete(order.id)
      let nextHeld = heldOrders.filter((o) => o.id !== order.id)

      // If cashier currently has items in cart, automatically park them in Supabase so zero work is lost
      if (cartItems.length > 0) {
        const subtotal = cartItems.reduce((acc, item) => acc + item.total, 0)
        const discountAmount = subtotal * (discountPercent / 100)
        const total = Math.max(0, subtotal - discountAmount) * 1.14
        const autoParked = await api.heldOrders.create({
          merchantId: activeMerchant.id,
          branchId: activeBranch?.id || null,
          label: isAr ? `طلب معلق تلقائياً` : `Auto-Held Order`,
          cashierName: activeCashier?.name || (isAr ? 'الكاشير' : 'Cashier'),
          items: cartItems,
          discountPercent,
          total,
        })
        nextHeld = [autoParked, ...nextHeld]
      }

      // Re-hydrate latest product stocks for resumed items
      const hydratedItems = order.items.map((item) => {
        if (item.product.id.startsWith('svc-')) return item
        const fresh = storeProducts.find((p) => p.id === item.product.id)
        return fresh ? { ...item, product: fresh } : item
      })

      setHeldOrders(nextHeld)
      setCartItems(hydratedItems)
      setDiscountPercent(order.discountPercent || 0)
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

  // Delete a held order from Supabase
  const handleDeleteHeldOrder = async (orderId: string) => {
    const target = heldOrders.find((o) => o.id === orderId)
    try {
      await api.heldOrders.delete(orderId)
      setHeldOrders((prev) => prev.filter((o) => o.id !== orderId))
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

    const subtotal = cartItems.reduce((acc, item) => acc + item.total, 0)
    const discountTotal = subtotal * (discountPercent / 100)
    const taxable = Math.max(0, subtotal - discountTotal)
    const taxTotal = taxable * 0.14
    const grandTotal = taxable + taxTotal

    const invItems = cartItems.map((i) => {
      const displayName = i.note?.trim()
        ? `${i.product.name} (${i.note.trim()})`
        : i.product.name
      return {
        productId: i.product.id.startsWith('svc-') ? null : i.product.id,
        productName: displayName,
        name: displayName,
        barcode: i.product.barcode || '',
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        total: i.total,
        totalPrice: i.total,
      }
    })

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
        grandTotal,
        status: 'PAID',
        paymentMethod,
        notes: formattedNotes,
      })

      fetchFromBackend().catch(() => {})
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
        isAr
          ? `تم استخراج الفاتورة رقم ${inv.invoiceNumber} بنجاح!`
          : `Invoice #${inv.invoiceNumber} issued successfully!`
      )
      return inv
    } catch (err: any) {
      toast.error(err.message || (isAr ? 'فشل تسجيل الفاتورة' : 'Failed to issue invoice'))
      return null
    }
  }

  // If cashier session is locked, show PIN Unlock Screen
  if (!activeCashier) {
    return (
      <PosPinScreen
        merchant={activeMerchant}
        cashiers={merchantStaff}
        branches={storeBranches}
        defaultCashierId={currentUser.id}
        onUnlock={(cashier) => {
          playBeep('success')
          setActiveCashier(cashier)
          if (cashier.branchId) {
            const assigned =
              storeBranches.find((b) => b.id === cashier.branchId) ||
              branches.find((b) => b.id === cashier.branchId) ||
              null
            if (assigned) setActiveBranch(assigned)
          }
          toast.success(
            isAr
              ? `مرحباً بك ${cashier.name}! تم فتح نقطة البيع`
              : `Welcome ${cashier.name}! POS Terminal unlocked`
          )
        }}
        onExit={() => {
          if (window.opener) {
            window.close()
          } else {
            navigate({ to: '/dashboard' })
          }
        }}
      />
    )
  }

  // Active POS Terminal Workspace
  return (
    <div
      dir={dir}
      className='min-h-screen lg:h-screen w-full bg-[#f5f7f5] dark:bg-[#131314] text-[#101410] dark:text-neutral-100 select-none font-sans flex flex-col p-3 sm:p-4 gap-3.5 overflow-x-hidden lg:overflow-hidden transition-colors'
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
          onSelectBranch={(b) => setActiveBranch(b)}
          onOpenReturns={() => setIsReturnOpen(true)}
          onLockTerminal={() => {
            setActiveCashier(null)
            toast.info(isAr ? 'تم قفل شاشة الكاشير' : 'Cashier terminal locked')
          }}
          onExitPOS={() => {
            if (window.opener) {
              window.close()
            } else {
              navigate({ to: '/dashboard' })
            }
          }}
        />
      </div>

      {/* ── Main POS Workspace: Catalog (Left) + Cart (Right) — Full height with independent scroll ── */}
      <div className='flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-4 items-stretch'>
        <PosCatalog
          products={storeProducts}
          categories={storeCategories}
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
          isScannerPaused={isCheckoutOpen || isReturnOpen || isHeldOrdersOpen || isInvoiceSearchOpen}
        />

        <PosCart
          cartItems={cartItems}
          discountPercent={discountPercent}
          onDiscountChange={setDiscountPercent}
          onUpdateQuantity={handleUpdateQuantity}
          onUpdateItemNote={handleUpdateItemNote}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
          onHoldOrder={handleHoldOrder}
          onOpenCheckout={() => setIsCheckoutOpen(true)}
        />
      </div>

      {/* ── Checkout & Thermal Receipt Modal ── */}
      <PosCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        merchant={activeMerchant}
        branch={activeBranch}
        cashier={activeCashier}
        cartItems={cartItems}
        discountPercent={discountPercent}
        template={invoiceTemplate}
        onCompleteSale={handleCompleteSale}
        onNewOrder={() => {
          setCartItems([])
          setDiscountPercent(0)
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
          fetchFromBackend().catch(() => {})
        }}
      />
    </div>
  )
}
