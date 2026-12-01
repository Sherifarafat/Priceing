import { create } from 'zustand'
import { toast } from 'sonner'
import { api, isOfflineNetworkError } from './api-client'
import {
  listOfflineOps,
  removeOfflineOp,
  updateOfflineOp,
  type QueuedOfflineOp,
} from './pos-offline-db'

interface OfflineSyncState {
  isOnline: boolean
  isSyncing: boolean
  pendingOps: QueuedOfflineOp[]
  pendingCount: number
  lastSyncedAt: string | null
  lastSyncError: string | null

  markOnline: () => void
  markOffline: () => void
  refreshQueue: () => Promise<QueuedOfflineOp[]>
  checkConnectivity: () => Promise<boolean>
  syncNow: (options?: { silent?: boolean }) => Promise<{ syncedCount: number; remaining: number }>
  retryOp: (clientOpId: string) => Promise<void>
  discardOp: (clientOpId: string) => Promise<void>
}

let syncInFlight = false
let engineInitialized = false
let heartbeatTimer: number | null = null
let onSyncedListener: (() => Promise<void> | void) | null = null

export function registerOfflineSyncCallback(cb: () => Promise<void> | void) {
  onSyncedListener = cb
}

function isArabicLocale(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.dir === 'rtl' || document.documentElement.lang === 'ar'
}

export const useOfflineSyncStore = create<OfflineSyncState>((set, get) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  pendingOps: [],
  pendingCount: 0,
  lastSyncedAt: null,
  lastSyncError: null,

  markOnline: () => {
    const wasOffline = !get().isOnline
    set({ isOnline: true })
    if (wasOffline) {
      get().syncNow().catch(() => {})
    }
  },

  markOffline: () => {
    set({ isOnline: false })
  },

  refreshQueue: async () => {
    const ops = await listOfflineOps()
    set({
      pendingOps: ops,
      pendingCount: ops.length,
    })
    return ops
  },

  checkConnectivity: async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      set({ isOnline: false })
      return false
    }
    try {
      const res = await api.health.checkDb()
      const ok = Boolean(res && res.ok)
      set({ isOnline: ok })
      return ok
    } catch {
      set({ isOnline: false })
      return false
    }
  },

  syncNow: async (options = {}) => {
    if (syncInFlight) {
      const ops = await get().refreshQueue()
      return { syncedCount: 0, remaining: ops.length }
    }

    const ops = await get().refreshQueue()
    if (ops.length === 0) {
      const online = await get().checkConnectivity()
      if (online) {
        set({ lastSyncedAt: new Date().toISOString(), lastSyncError: null })
      }
      return { syncedCount: 0, remaining: 0 }
    }

    // Verify real Supabase reachability before draining queue
    const online = await get().checkConnectivity()
    if (!online) {
      return { syncedCount: 0, remaining: ops.length }
    }

    syncInFlight = true
    set({ isSyncing: true, lastSyncError: null })

    let syncedCount = 0
    let hitOffline = false

    try {
      // Drain strictly in FIFO order
      for (const op of ops) {
        if (op.status === 'FAILED' && options.silent) {
          continue
        }

        await updateOfflineOp(op.clientOpId, { status: 'SYNCING', lastError: null })
        await get().refreshQueue()

        try {
          if (op.type === 'CREATE_INVOICE') {
            await api.invoices.create({
              ...op.payload,
              clientOpId: op.clientOpId,
              issuedAt: op.payload?.issuedAt || op.createdAt,
              fromOfflineSync: true,
            })
            await removeOfflineOp(op.clientOpId)
            syncedCount++
          } else if (op.type === 'CREATE_HELD_ORDER') {
            await api.heldOrders.create(op.payload)
            await removeOfflineOp(op.clientOpId)
            syncedCount++
          } else if (op.type === 'DELETE_HELD_ORDER') {
            try {
              if (op.targetId) {
                await api.heldOrders.delete(op.targetId)
              }
            } catch (delErr: any) {
              // 404 means already deleted on server — treat as safely synced
              if (delErr?.status !== 404) throw delErr
            }
            await removeOfflineOp(op.clientOpId)
            syncedCount++
          }
        } catch (err: any) {
          if (isOfflineNetworkError(err)) {
            await updateOfflineOp(op.clientOpId, {
              status: 'PENDING',
              lastError: null,
            })
            set({ isOnline: false })
            hitOffline = true
            break
          }

          // Non-network server error: keep in queue as FAILED so zero data is ever lost
          const errMsg = err?.message || 'Sync error'
          await updateOfflineOp(op.clientOpId, {
            status: 'FAILED',
            retryCount: (op.retryCount || 0) + 1,
            lastError: errMsg,
          })
          set({ lastSyncError: errMsg })
        }
      }

      const remainingOps = await get().refreshQueue()

      if (syncedCount > 0) {
        set({ lastSyncedAt: new Date().toISOString() })

        // Trigger full Supabase refresh so real invoice numbers, stocks, clients & held orders update everywhere
        if (onSyncedListener) {
          try {
            await onSyncedListener()
          } catch {}
        }

        try {
          const bc = new BroadcastChannel('saas_inventory_sync')
          bc.postMessage({ type: 'OFFLINE_SYNC_COMPLETED', syncedCount, at: Date.now() })
          bc.close()
        } catch {}

        const isAr = isArabicLocale()
        toast.success(
          isAr
            ? `تمت مزامنة ${syncedCount} عملية أوفلاين مع السيرفر بنجاح ✓`
            : `Synced ${syncedCount} offline transaction${syncedCount > 1 ? 's' : ''} to server ✓`
        )
      } else if (!hitOffline && remainingOps.length === 0) {
        set({ lastSyncedAt: new Date().toISOString() })
      }

      return { syncedCount, remaining: remainingOps.length }
    } finally {
      syncInFlight = false
      set({ isSyncing: false })
    }
  },

  retryOp: async (clientOpId: string) => {
    await updateOfflineOp(clientOpId, { status: 'PENDING', lastError: null })
    await get().refreshQueue()
    await get().syncNow({ silent: false })
  },

  discardOp: async (clientOpId: string) => {
    await removeOfflineOp(clientOpId)
    await get().refreshQueue()
  },
}))

export async function cancelPendingOfflineHeldCreate(offlineHeldId: string): Promise<boolean> {
  const ops = await listOfflineOps()
  const match = ops.find(
    (op) => op.type === 'CREATE_HELD_ORDER' && op.offlineHeldId === offlineHeldId
  )
  if (!match) return false
  await removeOfflineOp(match.clientOpId)
  await useOfflineSyncStore.getState().refreshQueue()
  return true
}

export function initOfflineEngine(): void {
  if (typeof window === 'undefined' || engineInitialized) return
  engineInitialized = true

  const store = useOfflineSyncStore.getState()
  store.refreshQueue().catch(() => {})

  // Immediately verify real DB connectivity & flush any leftover queue from before reload
  store
    .checkConnectivity()
    .then((online) => {
      if (online) {
        useOfflineSyncStore.getState().syncNow({ silent: true }).catch(() => {})
      }
    })
    .catch(() => {})

  window.addEventListener('online', () => {
    useOfflineSyncStore.getState().syncNow({ silent: false }).catch(() => {})
  })

  window.addEventListener('offline', () => {
    useOfflineSyncStore.getState().markOffline()
  })

  window.addEventListener('focus', () => {
    const s = useOfflineSyncStore.getState()
    if (!s.isOnline || s.pendingCount > 0) {
      s.syncNow({ silent: true }).catch(() => {})
    }
  })

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      const s = useOfflineSyncStore.getState()
      if (!s.isOnline || s.pendingCount > 0) {
        s.syncNow({ silent: true }).catch(() => {})
      }
    }
  })

  // Periodic probe every 8 seconds whenever offline OR pending ops exist
  heartbeatTimer = window.setInterval(() => {
    if (document.hidden) return
    const s = useOfflineSyncStore.getState()
    if (!s.isOnline || s.pendingCount > 0) {
      s.syncNow({ silent: true }).catch(() => {})
    }
  }, 8000)

  // Keep reference to avoid unused var warnings
  void heartbeatTimer
}
