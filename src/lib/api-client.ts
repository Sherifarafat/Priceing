import { Branch, Category, Merchant, Product, Offer, ServiceCategory, ServiceItem, SubService, ProductAddon, User, AuditLog, Fee, Invoice, InvoiceTemplate, ReturnPolicy, Client } from '@/types/saas'
import { useGlobalLoadingStore } from './loading-store'
import {
  clearLocalDemoSession,
  handleLocalDemoApiRequest,
  isLocalDemoActive,
  isLocalDemoExpired,
} from './local-demo-sandbox'

const BASE_URL = '/api'

function getAuthHeader(): Record<string, string> {
  const isPosContext =
    typeof window !== 'undefined' &&
    (window.location.pathname.startsWith('/pos') ||
      Boolean(window.sessionStorage.getItem('pos_standalone_lock_merchant_id')))
  const posToken =
    typeof window !== 'undefined' ? window.sessionStorage.getItem('pos_auth_token') : null
  const token = (isPosContext && posToken) || localStorage.getItem('saas_auth_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export class ApiError extends Error {
  status: number
  isOffline: boolean

  constructor(message: string, status = 0, isOffline = false) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.isOffline = isOffline
  }
}

export function isOfflineNetworkError(err: unknown): boolean {
  if (!err) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (err instanceof ApiError) return err.isOffline
  const anyErr = err as any
  if (anyErr?.isOffline === true) return true
  if (anyErr?.name === 'AbortError' || anyErr?.name === 'TypeError') return true
  const status = Number(anyErr?.status || 0)
  if (status === 0 && typeof anyErr?.message === 'string') {
    const m = anyErr.message.toLowerCase()
    if (
      m.includes('failed to fetch') ||
      m.includes('networkerror') ||
      m.includes('network request failed') ||
      m.includes('load failed') ||
      m.includes('timed out') ||
      m.includes('database unreachable') ||
      m.includes("can't reach database server")
    ) {
      return true
    }
  }
  if (status === 502 || status === 503 || status === 504) return true
  return false
}

async function request<T>(
  endpoint: string,
  options: RequestInit & { silent?: boolean } = {},
  timeoutMs = 12000
): Promise<T> {
  // ── 24-Hour Local Demo Sandbox Interceptor (Zero backend / DB leakage) ──
  if (isLocalDemoExpired()) {
    clearLocalDemoSession()
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/sign-up')) {
      window.location.href = '/sign-up?demoExpired=1'
    }
    throw new ApiError('Your 24-hour Free Demo session has expired.', 401, false)
  }
  if (isLocalDemoActive()) {
    return handleLocalDemoApiRequest<T>(endpoint, options)
  }

  const { silent = false, ...fetchOptions } = options
  const method = (fetchOptions.method || 'GET').toUpperCase()
  const isMutation = method !== 'GET' && method !== 'HEAD'

  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...fetchOptions.headers,
  }

  const controller = new AbortController()
  const timer = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), timeoutMs) : null

  if (!silent) {
    useGlobalLoadingStore.getState().startRequest(isMutation)
  }

  try {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
      signal: fetchOptions.signal || controller.signal,
    })

    if (!res.ok) {
      let errorMsg = `HTTP ${res.status}`
      let isOffline = res.status === 502 || res.status === 503 || res.status === 504
      try {
        const data = await res.json()
        if (data?.error) errorMsg = data.error
        if (data?.offline === true) isOffline = true
        const low = String(errorMsg).toLowerCase()
        if (
          low.includes("can't reach database server") ||
          low.includes('database unreachable') ||
          low.includes('econnrefused') ||
          low.includes('etimedout') ||
          low.includes('enotfound')
        ) {
          isOffline = true
        }
      } catch {}
      throw new ApiError(errorMsg, res.status, isOffline)
    }

    return await res.json()
  } catch (err: any) {
    if (err instanceof ApiError) throw err
    const isAbort = err?.name === 'AbortError'
    throw new ApiError(
      isAbort ? 'Request timed out (Offline)' : err?.message || 'Network unavailable',
      0,
      true
    )
  } finally {
    if (timer !== null) window.clearTimeout(timer)
    if (!silent) {
      useGlobalLoadingStore.getState().endRequest(isMutation)
    }
  }
}

export const api = {
  // Health & Connectivity (silent background probe)
  health: {
    checkDb: () => request<{ ok: boolean; db: string; timestamp?: string }>('/health/db', { silent: true }, 4000),
  },

  // Auth
  auth: {
    login: (credentials: { username: string; password: string }) =>
      request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      }),
    register: (data: { name?: string; email: string; username?: string; password?: string; role?: string; merchantId?: string }) =>
      request<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    me: () => request<{ user: User }>('/auth/me'),
    switchDemoUser: (userId: string) =>
      request<{ token: string; user: User }>('/auth/switch-demo-user', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }),
  },

  // Users
  users: {
    list: () => request<User[]>('/users'),
    create: (data: Partial<User> & { password?: string }) =>
      request<User>('/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<User> & { password?: string }) =>
      request<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ message: string }>(`/users/${id}`, { method: 'DELETE' }),
  },

  // Merchants
  merchants: {
    list: () => request<Merchant[]>('/merchants'),
    get: (id: string) => request<Merchant>(`/merchants/${id}`),
    create: (data: Partial<Merchant>) =>
      request<Merchant>('/merchants', { method: 'POST', body: JSON.stringify(data) }),
    onboarding: (data: {
      name: string
      logo?: string
      phone?: string
      address?: string
      businessType?: string
      branchesCount: number
      email?: string
    }) =>
      request<{ merchant: Merchant; branches: Branch[]; user: User }>('/merchants/onboarding', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<Merchant>) =>
      request<Merchant>(`/merchants/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ message: string }>(`/merchants/${id}`, { method: 'DELETE' }),
  },

  // Branches
  branches: {
    list: (merchantId?: string) =>
      request<Branch[]>(`/branches${merchantId ? `?merchantId=${merchantId}` : ''}`),
    create: (data: { merchantId: string; name: string; address?: string; imageUrl?: string }) =>
      request<Branch>('/branches', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Branch>) =>
      request<Branch>(`/branches/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    regenerateQr: (id: string) =>
      request<{ message: string; oldToken: string; newToken: string; branch: Branch }>(
        `/branches/${id}/regenerate-qr`,
        { method: 'POST' }
      ),
    delete: (id: string) =>
      request<{ message: string }>(`/branches/${id}`, { method: 'DELETE' }),
  },

  // Categories
  categories: {
    list: (params?: { branchId?: string; merchantId?: string }) => {
      const query = new URLSearchParams()
      if (params?.branchId) query.append('branchId', params.branchId)
      if (params?.merchantId) query.append('merchantId', params.merchantId)
      return request<Category[]>(`/categories?${query.toString()}`)
    },
    create: (data: { name: string; branchId?: string | null; merchantId?: string }) =>
      request<Category>('/categories', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: { name?: string; branchId?: string | null }) =>
      request<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ message: string }>(`/categories/${id}`, { method: 'DELETE' }),
  },

  // Products
  products: {
    list: (params?: { search?: string; categoryId?: string; status?: string; merchantId?: string }) => {
      const query = new URLSearchParams()
      if (params?.search) query.append('search', params.search)
      if (params?.categoryId) query.append('categoryId', params.categoryId)
      if (params?.status) query.append('status', params.status)
      if (params?.merchantId) query.append('merchantId', params.merchantId)
      return request<Product[]>(`/products?${query.toString()}`)
    },
    create: (data: Partial<Product>) =>
      request<Product>('/products', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Product>) =>
      request<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ message: string }>(`/products/${id}`, { method: 'DELETE' }),
    bulkImport: (rows: any[], duplicateDecisions: Record<string, string>) =>
      request<{ imported: number; updated: number; skipped: number }>('/products/bulk-excel-import', {
        method: 'POST',
        body: JSON.stringify({ rows, duplicateDecisions }),
      }),
    bulkAdjustPrice: (data: {
      mode: 'FIXED' | 'PERCENTAGE'
      direction: 'INCREASE' | 'DECREASE'
      value: number
      merchantId?: string
      categoryId?: string
      status?: string
    }) =>
      request<{ updatedCount: number; products: Product[] }>('/products/bulk-price', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // Services
  services: {
    categories: {
      list: (branchId?: string) =>
        request<ServiceCategory[]>(`/services/categories${branchId ? `?branchId=${branchId}` : ''}`),
      create: (data: Partial<ServiceCategory>) =>
        request<ServiceCategory>('/services/categories', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: Partial<ServiceCategory>) =>
        request<ServiceCategory>(`/services/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: string) =>
        request<{ message: string }>(`/services/categories/${id}`, { method: 'DELETE' }),
    },
    items: {
      list: (categoryId?: string) =>
        request<ServiceItem[]>(`/services${categoryId ? `?categoryId=${categoryId}` : ''}`),
      create: (data: Partial<ServiceItem>) =>
        request<ServiceItem>('/services', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: Partial<ServiceItem>) =>
        request<ServiceItem>(`/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: string) =>
        request<{ message: string }>(`/services/${id}`, { method: 'DELETE' }),
    },
    subServices: {
      list: () => request<SubService[]>('/services/sub-services'),
      create: (data: Partial<SubService>) =>
        request<SubService>('/services/sub-services', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: Partial<SubService>) =>
        request<SubService>(`/services/sub-services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: string) =>
        request<{ message: string }>(`/services/sub-services/${id}`, { method: 'DELETE' }),
    },
    addons: {
      list: () => request<ProductAddon[]>('/services/add-ons'),
      create: (data: Partial<ProductAddon>) =>
        request<ProductAddon>('/services/add-ons', { method: 'POST', body: JSON.stringify(data) }),
      update: (id: string, data: Partial<ProductAddon>) =>
        request<ProductAddon>(`/services/add-ons/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
      delete: (id: string) =>
        request<{ message: string }>(`/services/add-ons/${id}`, { method: 'DELETE' }),
    },
  },

  // Scan Live POS
  scan: {
    getBranchContext: (qrToken: string) =>
      request<{
        branchId: string
        branchName: string
        address: string
        merchantId: string
        merchantName: string
        merchantLogo: string | null
      }>(`/scan/branch/${qrToken}`),
    lookup: (qrToken: string, barcode: string) =>
      request<Product>('/scan/lookup', {
        method: 'POST',
        body: JSON.stringify({ qrToken, barcode }),
      }),
  },

  // Reports & Analytics
  reports: {
    getAnalytics: () =>
      request<{
        kpis: {
          totalScans: number
          totalMerchants: number
          totalBranches: number
          totalProducts: number
          totalLogs: number
        }
        scanTrendsData: Array<{ day: string; scans: number }>
        merchantChartData: Array<{ name: string; branches: number; products: number }>
      }>('/reports/analytics'),
    getAuditLogs: () => request<AuditLog[]>('/reports/audit-logs'),
  },

  // Fees & Taxes
  fees: {
    list: (params?: { merchantId?: string }) =>
      request<Fee[]>(`/fees${params?.merchantId ? `?merchantId=${params.merchantId}` : ''}`),
    create: (data: Partial<Fee>) =>
      request<Fee>('/fees', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Fee>) =>
      request<Fee>(`/fees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) =>
      request<{ success: boolean; message: string }>(`/fees/${id}`, { method: 'DELETE' }),
  },

  // Invoices & Billing
  invoices: {
    getTemplate: (params?: { merchantId?: string }) =>
      request<InvoiceTemplate>(`/invoices/template${params?.merchantId ? `?merchantId=${params.merchantId}` : ''}`),
    updateTemplate: (data: Partial<InvoiceTemplate> & { merchantId?: string }) =>
      request<InvoiceTemplate>('/invoices/template', { method: 'PUT', body: JSON.stringify(data) }),
    getReturnPolicy: (merchantId?: string) =>
      request<ReturnPolicy>(
        `/invoices/return-policy${merchantId && merchantId !== 'all' ? `?merchantId=${encodeURIComponent(merchantId)}` : ''}`
      ),
    saveReturnPolicy: (data: ReturnPolicy) =>
      request<ReturnPolicy>('/invoices/return-policy', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    verifyReturnPin: (data: { merchantId?: string; pin: string }) =>
      request<{ valid: boolean }>('/invoices/verify-return-pin', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    returnItems: (
      id: string,
      data: {
        items?: Array<{ itemId: string; quantity: number }>
        reason?: string
        restock?: boolean
      }
    ) =>
      request<{ invoice: Invoice; refundAmount: number; isFullReturn: boolean }>(
        `/invoices/${id}/return`,
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    list: (params?: { merchantId?: string; branchId?: string; status?: string; search?: string }) => {
      const query = new URLSearchParams()
      if (params?.merchantId) query.set('merchantId', params.merchantId)
      if (params?.branchId) query.set('branchId', params.branchId)
      if (params?.status) query.set('status', params.status)
      if (params?.search) query.set('search', params.search)
      const qs = query.toString()
      return request<Invoice[]>(`/invoices${qs ? `?${qs}` : ''}`)
    },
    get: (id: string) => request<Invoice & { merchant: any }>(`/invoices/${id}`),
    create: (data: any) =>
      request<Invoice>('/invoices', { method: 'POST', body: JSON.stringify(data) }),
    updateStatus: (id: string, status: string) =>
      request<Invoice>(`/invoices/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
    delete: (id: string) =>
      request<{ success: boolean; message: string }>(`/invoices/${id}`, { method: 'DELETE' }),
  },

  // Offers & Discounts
  offers: {
    list: (params?: { merchantId?: string; isActive?: boolean }) => {
      const query = new URLSearchParams()
      if (params?.merchantId) query.set('merchantId', params.merchantId)
      if (params?.isActive !== undefined) query.set('isActive', String(params.isActive))
      const qs = query.toString()
      return request<Offer[]>(`/offers${qs ? `?${qs}` : ''}`)
    },
    create: (data: Partial<Offer>) =>
      request<Offer>('/offers', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Offer>) =>
      request<Offer>(`/offers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    toggle: (id: string, isActive?: boolean) =>
      request<Offer>(`/offers/${id}/toggle`, {
        method: 'PUT',
        body: JSON.stringify(isActive !== undefined ? { isActive } : {}),
      }),
    delete: (id: string) =>
      request<{ message: string }>(`/offers/${id}`, { method: 'DELETE' }),
  },

  // Direct Backend WhatsApp Integration (Baileys)
  whatsapp: {
    getStatus: (merchantId?: string) => {
      const qs = merchantId ? `?merchantId=${encodeURIComponent(merchantId)}` : ''
      return request<{
        status: 'disconnected' | 'connecting' | 'qr' | 'connected'
        qrDataUrl: string | null
        phoneNumber: string | null
        name: string | null
        lastError: string | null
      }>(`/whatsapp/status${qs}`)
    },
    connect: (merchantId?: string) =>
      request<{
        status: 'disconnected' | 'connecting' | 'qr' | 'connected'
        qrDataUrl: string | null
        phoneNumber: string | null
        name: string | null
        lastError: string | null
      }>('/whatsapp/connect', {
        method: 'POST',
        body: JSON.stringify({ merchantId }),
      }),
    disconnect: (merchantId?: string) =>
      request<{ success: boolean }>('/whatsapp/disconnect', {
        method: 'POST',
        body: JSON.stringify({ merchantId }),
      }),
    send: (data: { merchantId?: string; phone: string; message: string }) =>
      request<{ success: boolean; messageId?: string; to: string }>('/whatsapp/send', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    sendDocument: (data: {
      merchantId?: string
      phone: string
      pdfBase64: string
      fileName: string
      caption?: string
      invoiceId?: string
      customerName?: string
    }) =>
      request<{ success: boolean; messageId?: string; to: string }>('/whatsapp/send-document', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // Clients CRM & Bulk WhatsApp Broadcast
  clients: {
    list: (params?: { merchantId?: string; search?: string }) => {
      const qs = new URLSearchParams()
      if (params?.merchantId) qs.set('merchantId', params.merchantId)
      if (params?.search) qs.set('search', params.search)
      const q = qs.toString()
      return request<Client[]>(`/clients${q ? `?${q}` : ''}`)
    },
    lookup: (phone: string, merchantId?: string) => {
      const qs = new URLSearchParams({ phone })
      if (merchantId) qs.set('merchantId', merchantId)
      return request<{
        phone: string
        name: string | null
        existingClient: Client | null
        onWhatsApp: boolean
        source: string | null
      }>(`/clients/lookup?${qs.toString()}`)
    },
    create: (data: { name?: string; phone: string; notes?: string; merchantId?: string }) =>
      request<Client>('/clients', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { name?: string; phone?: string; notes?: string }) =>
      request<Client>(`/clients/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    lookupName: (id: string) =>
      request<{
        found: boolean
        name: string | null
        source?: string | null
        onWhatsApp?: boolean
        client: Client
      }>(`/clients/${id}/lookup-name`, { method: 'POST' }),
    delete: (id: string) =>
      request<{ success: boolean }>(`/clients/${id}`, { method: 'DELETE' }),
    bulkWhatsApp: (data: {
      merchantId?: string
      clientIds?: string[]
      sendToAll?: boolean
      message: string
    }) =>
      request<{
        total: number
        sentCount: number
        failedCount: number
        results: Array<{
          clientId: string
          phone: string
          name: string | null
          success: boolean
          error?: string
        }>
      }>('/clients/bulk-whatsapp', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // Live DB-grounded AI Copilot (Free Zero-Key + Groq/Gemini/OpenRouter/Ollama)
  ai: {
    getConfig: (merchantId?: string) => {
      const qs = merchantId ? `?merchantId=${encodeURIComponent(merchantId)}` : ''
      return request<AiConfigDto>(`/ai/config${qs}`)
    },
    saveConfig: (data: {
      merchantId?: string
      provider?: AiProviderType
      model?: string
      apiKey?: string
      ollamaUrl?: string
    }) =>
      request<AiConfigDto>('/ai/config', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    getSummary: (merchantId?: string) => {
      const qs = merchantId ? `?merchantId=${encodeURIComponent(merchantId)}` : ''
      return request<AiSystemSummaryDto>(`/ai/summary${qs}`)
    },
    chat: (data: {
      merchantId?: string
      message: string
      history?: { role: 'user' | 'assistant'; content: string }[]
      provider?: AiProviderType
      model?: string
    }) =>
      request<AiChatResponseDto>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // POS Standalone Bootstrap & PIN Auth (Merchant-Isolated)
  pos: {
    bootstrap: (merchantId: string) =>
      request<{
        merchant: Merchant
        branches: Branch[]
        categories: Category[]
        products: Product[]
        users: User[]
        fees: Fee[]
        offers: Offer[]
        invoiceTemplate: InvoiceTemplate | null
        clients: Client[]
        heldOrders: any[]
        serviceCategories: ServiceCategory[]
        serviceItems: ServiceItem[]
        subServices: SubService[]
      }>(`/pos/bootstrap/${encodeURIComponent(merchantId)}`),
    pinLogin: (data: { merchantId: string; userId: string; pin: string }) =>
      request<{ token: string; user: User }>('/pos/pin-login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  // POS Held Orders (persisted in Supabase PostgreSQL)
  heldOrders: {
    list: (merchantId?: string) => {
      const qs = merchantId ? `?merchantId=${encodeURIComponent(merchantId)}` : ''
      return request<any[]>(`/held-orders${qs}`)
    },
    create: (data: {
      merchantId: string
      branchId?: string | null
      label: string
      cashierName?: string
      items: any[]
      discountPercent: number
      total: number
    }) =>
      request<any>('/held-orders', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<{ success: boolean; id: string }>(`/held-orders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },
}

export type SmsProviderType = 'DEMO' | 'SMSMISR' | 'TWILIO' | 'ANDROID_GATEWAY' | 'CUSTOM_WEBHOOK'

export interface SmsGatewayConfigDto {
  enabled: boolean
  provider: SmsProviderType
  senderName: string
  smsmisrUsername?: string
  smsmisrPassword?: string
  smsmisrSenderId?: string
  smsmisrEnvironment?: '1' | '2'
  twilioAccountSid?: string
  twilioAuthToken?: string
  twilioFromNumber?: string
  androidGatewayUrl?: string
  androidGatewayFormat?: 'CAPCOM' | 'TRACCAR'
  androidUsername?: string
  androidPassword?: string
  androidApiKey?: string
  customWebhookUrl?: string
  customMethod?: 'POST' | 'GET'
  customAuthHeader?: string
  customBodyTemplate?: string
  updatedAt?: string
}

export interface SmsLogEntryDto {
  id: string
  to: string
  message: string
  invoiceNumber?: string
  provider: SmsProviderType
  status: 'SENT' | 'DEMO_SENT' | 'FAILED'
  messageId?: string
  error?: string
  createdAt: string
}

export type AiProviderType =
  | 'FREE_POLLINATIONS'
  | 'GROQ'
  | 'GEMINI'
  | 'OPENROUTER'
  | 'OLLAMA'

export interface AiConfigDto {
  provider: AiProviderType
  model: string
  ollamaUrl?: string
  hasApiKey: boolean
  updatedAt?: string
}

export interface AiSystemSummaryDto {
  scope: string
  totalRevenue: number
  todayRevenue: number
  invoiceCount: number
  productsCount: number
  lowStockCount: number
  branchesCount: number
  activeOffersCount: number
  totalScans: number
  generatedAt: string
}

export interface AiKpiCardDto {
  label: string
  value: string
  hint?: string
}

export interface AiChartSpecDto {
  id: string
  title: string
  type: 'bar' | 'area' | 'pie'
  valueSuffix?: string
  data: { name: string; value: number; secondary?: number }[]
}

export interface AiChatResponseDto {
  reply: string
  providerUsed: string
  modelUsed: string
  fallbackUsed: boolean
  kpis?: AiKpiCardDto[]
  charts?: AiChartSpecDto[]
  suggestions?: string[]
  generatedAt: string
}
