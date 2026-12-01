import type {
  Branch,
  Category,
  Client,
  Fee,
  Invoice,
  InvoiceTemplate,
  Merchant,
  Offer,
  Product,
  ProductAddon,
  ServiceCategory,
  ServiceItem,
  SubService,
  User,
} from '@/types/saas'
import type { HeldOrder } from '@/features/pos/types'

const DB_NAME = 'green_pos_offline_v1'
const DB_VERSION = 1
const STORE_SNAPSHOT = 'snapshots'
const STORE_QUEUE = 'sync_queue'

export interface PosOfflineSnapshot {
  key: 'latest'
  updatedAt: string
  merchants: Merchant[]
  branches: Branch[]
  categories: Category[]
  products: Product[]
  serviceCategories: ServiceCategory[]
  serviceItems: ServiceItem[]
  subServices: SubService[]
  productAddons: ProductAddon[]
  users: User[]
  fees: Fee[]
  offers: Offer[]
  invoices: Invoice[]
  invoiceTemplate: InvoiceTemplate | null
  clients: Client[]
  heldOrdersByMerchant: Record<string, HeldOrder[]>
}

export type OfflineOpType = 'CREATE_INVOICE' | 'CREATE_HELD_ORDER' | 'DELETE_HELD_ORDER'
export type OfflineOpStatus = 'PENDING' | 'SYNCING' | 'FAILED'

export interface QueuedOfflineOp {
  clientOpId: string
  type: OfflineOpType
  merchantId: string
  branchId?: string | null
  createdAt: string
  status: OfflineOpStatus
  retryCount: number
  lastError?: string | null
  // For CREATE_INVOICE
  offlineInvoiceId?: string
  offlineInvoiceNumber?: string
  grandTotal?: number
  itemCount?: number
  // For CREATE_HELD_ORDER / DELETE_HELD_ORDER
  offlineHeldId?: string
  targetId?: string
  label?: string
  payload: any
}

export function generateClientOpId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function generateOfflineInvoiceNumber(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const ss = String(now.getSeconds()).padStart(2, '0')
  const rand = Math.floor(100 + Math.random() * 900)
  return `OFF-${y}${m}${d}-${hh}${mm}${ss}-${rand}`
}

let dbPromise: Promise<IDBDatabase> | null = null

function openOfflineDb(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.reject(new Error('IndexedDB unavailable'))
  }
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) {
        db.createObjectStore(STORE_SNAPSHOT, { keyPath: 'key' })
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const queueStore = db.createObjectStore(STORE_QUEUE, { keyPath: 'clientOpId' })
        queueStore.createIndex('createdAt', 'createdAt', { unique: false })
      }
    }

    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }

    req.onerror = () => {
      dbPromise = null
      reject(req.error || new Error('Failed to open IndexedDB'))
    }
  })

  return dbPromise
}

function txDone<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function loadPosSnapshot(): Promise<PosOfflineSnapshot | null> {
  try {
    const db = await openOfflineDb()
    const tx = db.transaction(STORE_SNAPSHOT, 'readonly')
    const store = tx.objectStore(STORE_SNAPSHOT)
    const res = await txDone<PosOfflineSnapshot | undefined>(store.get('latest'))
    return res || null
  } catch {
    return null
  }
}

export async function savePosSnapshot(
  partial: Partial<Omit<PosOfflineSnapshot, 'key' | 'updatedAt'>>
): Promise<void> {
  try {
    const db = await openOfflineDb()
    const existing = await loadPosSnapshot()
    const next: PosOfflineSnapshot = {
      key: 'latest',
      updatedAt: new Date().toISOString(),
      merchants: partial.merchants ?? existing?.merchants ?? [],
      branches: partial.branches ?? existing?.branches ?? [],
      categories: partial.categories ?? existing?.categories ?? [],
      products: partial.products ?? existing?.products ?? [],
      serviceCategories: partial.serviceCategories ?? existing?.serviceCategories ?? [],
      serviceItems: partial.serviceItems ?? existing?.serviceItems ?? [],
      subServices: partial.subServices ?? existing?.subServices ?? [],
      productAddons: partial.productAddons ?? existing?.productAddons ?? [],
      users: partial.users ?? existing?.users ?? [],
      fees: partial.fees ?? existing?.fees ?? [],
      offers: partial.offers ?? existing?.offers ?? [],
      invoices: partial.invoices ?? existing?.invoices ?? [],
      invoiceTemplate:
        partial.invoiceTemplate !== undefined
          ? partial.invoiceTemplate
          : (existing?.invoiceTemplate ?? null),
      clients: partial.clients ?? existing?.clients ?? [],
      heldOrdersByMerchant:
        partial.heldOrdersByMerchant ?? existing?.heldOrdersByMerchant ?? {},
    }

    const tx = db.transaction(STORE_SNAPSHOT, 'readwrite')
    tx.objectStore(STORE_SNAPSHOT).put(next)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // Ignore private-mode quota failures gracefully
  }
}

export async function listOfflineOps(): Promise<QueuedOfflineOp[]> {
  try {
    const db = await openOfflineDb()
    const tx = db.transaction(STORE_QUEUE, 'readonly')
    const all = await txDone<QueuedOfflineOp[]>(tx.objectStore(STORE_QUEUE).getAll())
    return (all || []).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  } catch {
    return []
  }
}

export async function enqueueOfflineOp(op: QueuedOfflineOp): Promise<void> {
  const db = await openOfflineDb()
  const tx = db.transaction(STORE_QUEUE, 'readwrite')
  tx.objectStore(STORE_QUEUE).put(op)
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function updateOfflineOp(
  clientOpId: string,
  patch: Partial<QueuedOfflineOp>
): Promise<void> {
  try {
    const db = await openOfflineDb()
    const tx = db.transaction(STORE_QUEUE, 'readwrite')
    const store = tx.objectStore(STORE_QUEUE)
    const existing = await txDone<QueuedOfflineOp | undefined>(store.get(clientOpId))
    if (!existing) return
    store.put({ ...existing, ...patch })
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {}
}

export async function removeOfflineOp(clientOpId: string): Promise<void> {
  try {
    const db = await openOfflineDb()
    const tx = db.transaction(STORE_QUEUE, 'readwrite')
    tx.objectStore(STORE_QUEUE).delete(clientOpId)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {}
}

export async function applyOfflineInvoiceToSnapshot(offlineInvoice: Invoice): Promise<void> {
  const snap = await loadPosSnapshot()
  if (!snap) return

  const soldByProduct = new Map<string, number>()
  for (const it of offlineInvoice.items || []) {
    if (it.productId) {
      const q = Math.max(1, Number(it.quantity) || 1)
      soldByProduct.set(it.productId, (soldByProduct.get(it.productId) || 0) + q)
    }
  }

  const nextProducts =
    soldByProduct.size > 0
      ? snap.products.map((p) => {
          const sold = soldByProduct.get(p.id)
          if (!sold) return p
          return { ...p, stocks: Math.max(0, (p.stocks ?? 0) - sold) }
        })
      : snap.products

  const nextInvoices = [
    offlineInvoice,
    ...snap.invoices.filter((inv) => inv.id !== offlineInvoice.id),
  ]

  // Also cache customer phone/name locally so repeat offline sales auto-fill
  let nextClients = snap.clients || []
  if (offlineInvoice.customerPhone && offlineInvoice.customerPhone.trim()) {
    const cleanPhone = offlineInvoice.customerPhone.replace(/\D/g, '')
    const existsIdx = nextClients.findIndex(
      (c) => c.merchantId === offlineInvoice.merchantId && c.phone.replace(/\D/g, '') === cleanPhone
    )
    if (existsIdx === -1) {
      nextClients = [
        {
          id: `off-client-${Date.now()}`,
          merchantId: offlineInvoice.merchantId,
          phone: offlineInvoice.customerPhone.trim(),
          name: offlineInvoice.customerName || null,
          whatsappName: null,
          notes: null,
          totalOrders: 1,
          totalSpent: offlineInvoice.grandTotal || 0,
          lastOrderAt: offlineInvoice.issuedAt,
          createdAt: offlineInvoice.issuedAt,
          updatedAt: offlineInvoice.issuedAt,
        },
        ...nextClients,
      ]
    }
  }

  await savePosSnapshot({
    products: nextProducts,
    invoices: nextInvoices,
    clients: nextClients,
  })
}

export async function saveOfflineHeldOrders(
  merchantId: string,
  orders: HeldOrder[]
): Promise<void> {
  const snap = await loadPosSnapshot()
  const map = { ...(snap?.heldOrdersByMerchant || {}), [merchantId]: orders }
  await savePosSnapshot({ heldOrdersByMerchant: map })
}

export async function loadOfflineHeldOrders(merchantId: string): Promise<HeldOrder[]> {
  const snap = await loadPosSnapshot()
  return snap?.heldOrdersByMerchant?.[merchantId] || []
}

export async function lookupOfflineClientByPhone(
  merchantId: string,
  rawPhone: string
): Promise<{ name: string | null; source: string | null }> {
  const digits = rawPhone.replace(/\D/g, '')
  if (digits.length < 7) return { name: null, source: null }
  const snap = await loadPosSnapshot()
  if (!snap?.clients?.length) return { name: null, source: null }

  const tail = digits.slice(-9)
  const found = snap.clients.find((c) => {
    if (merchantId && c.merchantId && c.merchantId !== merchantId) return false
    const cDigits = (c.phone || '').replace(/\D/g, '')
    return cDigits === digits || cDigits.endsWith(tail)
  })
  if (found && (found.name || found.whatsappName)) {
    return { name: found.name || found.whatsappName || null, source: 'db' }
  }
  return { name: null, source: null }
}
