import {
  DEFAULT_MERCHANT_FEATURES,
  type AuditLog,
  type Branch,
  type Category,
  type Client,
  type Fee,
  type Invoice,
  type InvoiceItem,
  type InvoiceTemplate,
  type Merchant,
  type Offer,
  type Product,
  type ProductActiveOffer,
  type ProductAddon,
  type ReturnPolicy,
  type ServiceCategory,
  type ServiceItem,
  type SubService,
  type User,
} from '@/types/saas'
import { useAuthStore } from '@/stores/auth-store'

export const LOCAL_DEMO_STORAGE_KEY = 'greenscan_local_demo_v1'
export const LOCAL_DEMO_TOKEN_PREFIX = 'local-demo-token-'
export const LOCAL_DEMO_DURATION_MS = 24 * 60 * 60 * 1000 // Strictly 24 hours

export interface LocalDemoRegistrationInput {
  ownerName: string
  email: string
  phone: string
  storeName: string
  storeLogo?: string
  businessType: string
  address: string
  branchesCount: number
  isAr?: boolean
}

export interface LocalDemoState {
  version: 1
  active: boolean
  startedAt: number
  expiresAt: number
  token: string
  merchantId: string
  userId: string
  merchant: Merchant
  branches: Branch[]
  users: User[]
  categories: Category[]
  products: Product[]
  offers: Offer[]
  fees: Fee[]
  clients: Client[]
  invoices: Invoice[]
  invoiceTemplate: InvoiceTemplate
  returnPolicy: ReturnPolicy
  heldOrders: any[]
  serviceCategories: ServiceCategory[]
  serviceItems: ServiceItem[]
  subServices: SubService[]
  productAddons: ProductAddon[]
  auditLogs: AuditLog[]
  scanCount: number
  whatsappConnected: boolean
  whatsappPhone: string | null
  aiConfig: {
    provider: 'FREE_POLLINATIONS' | 'GROQ' | 'GEMINI' | 'OPENROUTER' | 'OLLAMA'
    model: string
    hasApiKey: boolean
    updatedAt: string
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function getCurrentActiveToken(): string {
  if (typeof window === 'undefined') return ''
  try {
    const isPosContext =
      window.location.pathname.startsWith('/pos') ||
      Boolean(window.sessionStorage.getItem('pos_standalone_lock_merchant_id'))
    const posToken = window.sessionStorage.getItem('pos_auth_token')
    if (isPosContext && posToken) return posToken
    const lsToken = window.localStorage.getItem('saas_auth_token')
    if (lsToken) return lsToken
    return useAuthStore.getState().auth.accessToken || ''
  } catch {
    return ''
  }
}

export function isDemoToken(token: string | null | undefined): boolean {
  return Boolean(token && token.startsWith(LOCAL_DEMO_TOKEN_PREFIX))
}

export function getLocalDemoState(): LocalDemoState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCAL_DEMO_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as LocalDemoState
    if (!parsed || parsed.version !== 1 || !parsed.merchantId) return null
    return parsed
  } catch {
    return null
  }
}

export function saveLocalDemoState(state: LocalDemoState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCAL_DEMO_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage quota exceeded
  }
}

/**
 * True when the active session belongs to a live, unexpired 24-hour local demo.
 */
export function isLocalDemoActive(): boolean {
  const state = getLocalDemoState()
  if (!state || !state.active) return false
  const activeToken = getCurrentActiveToken()
  // Also recognize /pos?merchantId=<demoMerchantId> or /receipt when local demo is stored
  const isDemoMerchantInUrl =
    typeof window !== 'undefined' &&
    (window.location.search.includes(state.merchantId) ||
      window.sessionStorage.getItem('pos_standalone_lock_merchant_id') === state.merchantId)

  const belongsToDemo = isDemoToken(activeToken) || (!activeToken && isDemoMerchantInUrl) || isDemoMerchantInUrl
  if (!belongsToDemo) return false
  return Date.now() < state.expiresAt
}

/**
 * True when the user's current session is a local demo whose 24-hour window has elapsed.
 */
export function isLocalDemoExpired(): boolean {
  const activeToken = getCurrentActiveToken()
  const state = getLocalDemoState()
  if (isDemoToken(activeToken)) {
    if (!state) return true
    return Date.now() >= state.expiresAt
  }
  if (
    state &&
    typeof window !== 'undefined' &&
    (window.location.search.includes(state.merchantId) ||
      window.sessionStorage.getItem('pos_standalone_lock_merchant_id') === state.merchantId)
  ) {
    return Date.now() >= state.expiresAt
  }
  return false
}

export function getLocalDemoRemainingMs(): number {
  const state = getLocalDemoState()
  if (!state) return 0
  return Math.max(0, state.expiresAt - Date.now())
}

export function clearLocalDemoSession(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(LOCAL_DEMO_STORAGE_KEY)
      window.localStorage.removeItem('saas_auth_token')
      window.sessionStorage.removeItem('pos_auth_token')
      window.sessionStorage.removeItem('pos_standalone_lock_merchant_id')
    } catch {}
  }
  useAuthStore.getState().auth.reset()
}

function computeProductActiveOffer(product: Product, offers: Offer[]): ProductActiveOffer | null {
  const matching = offers.filter(
    (o) => o.isActive && Array.isArray(o.productIds) && o.productIds.includes(product.id)
  )
  if (matching.length === 0) return null

  let best: ProductActiveOffer | null = null
  for (const offer of matching) {
    const rawDiscount =
      offer.discountType === 'PERCENTAGE'
        ? (product.price * offer.discountValue) / 100
        : offer.discountValue
    const discountedPrice = Math.max(0, Number((product.price - rawDiscount).toFixed(2)))
    const discountPercent =
      product.price > 0 ? Math.round(((product.price - discountedPrice) / product.price) * 100) : 0
    if (!best || discountedPrice < best.discountedPrice) {
      best = {
        id: offer.id,
        title: offer.title,
        description: offer.description || null,
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        originalPrice: product.price,
        discountedPrice,
        discountPercent,
      }
    }
  }
  return best
}

function hydrateProducts(products: Product[], offers: Offer[]): Product[] {
  return products.map((p) => ({
    ...p,
    activeOffer: computeProductActiveOffer(p, offers),
  }))
}

function pushDemoAuditLog(
  state: LocalDemoState,
  actionType: string,
  entity: string,
  details: string
) {
  const actor = state.users[0]
  const allowedEntities: AuditLog['entityType'][] = [
    'Merchant',
    'Branch',
    'Product',
    'Category',
    'User',
    'Excel',
    'MerchantType',
    'Currency',
    'Role',
    'Offer',
  ]
  const entityType: AuditLog['entityType'] = allowedEntities.includes(
    entity as AuditLog['entityType']
  )
    ? (entity as AuditLog['entityType'])
    : 'Merchant'
  const log: AuditLog = {
    id: uid('demo-log'),
    actorUserId: actor?.id || state.userId,
    actorEmail: actor?.email || state.merchant.email,
    actionType,
    entityType,
    entityId: state.merchantId,
    newValues: { details },
    createdAt: new Date().toISOString(),
  }
  state.auditLogs = [log, ...state.auditLogs].slice(0, 100)
}

function buildStarterCatalog(
  merchantId: string,
  branchId: string,
  businessType: string,
  isAr: boolean,
  nowIso: string
): { categories: Category[]; products: Product[] } {
  const cat1: Category = {
    id: uid('demo-cat'),
    merchantId,
    name: isAr ? 'الأكثر مبيعاً' : 'Best Sellers',
    branchId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }
  const cat2: Category = {
    id: uid('demo-cat'),
    merchantId,
    name: isAr ? 'وصل حديثاً' : 'New Arrivals',
    branchId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }
  const cat3: Category = {
    id: uid('demo-cat'),
    merchantId,
    name:
      businessType.toLowerCase().includes('cosmetic') || businessType.includes('تجميل')
        ? isAr
          ? 'العناية والعطور'
          : 'Beauty & Care'
        : businessType.toLowerCase().includes('fashion') || businessType.includes('ملابس')
          ? isAr
            ? 'إكسسوارات'
            : 'Accessories'
          : isAr
            ? 'عروض مميزة'
            : 'Featured Picks',
    branchId,
    createdAt: nowIso,
    updatedAt: nowIso,
  }

  const products: Product[] = [
    {
      id: uid('demo-prod'),
      merchantId,
      name: isAr ? 'سماعة بلوتوث ستوديو برو' : 'Studio Wireless Headset Pro',
      barcode: '622100001001',
      price: 1850,
      stocks: 42,
      description: isAr
        ? 'صوت نقي وعزل ضوضاء احترافي مع بطارية 40 ساعة.'
        : 'Crisp audio with active noise cancellation and 40h battery.',
      imageUrl: '/products/pin-2-406731410121709327.jpg',
      categoryId: cat1.id,
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: uid('demo-prod'),
      merchantId,
      name: isAr ? 'حذاء رياضي كاجوال أبيض' : 'Minimalist Urban Sneakers',
      barcode: '622100001002',
      price: 1450,
      stocks: 36,
      description: isAr
        ? 'تصميم مريح للاستخدام اليومي بخامات عالية الجودة.'
        : 'Lightweight everyday comfort with breathable knit upper.',
      imageUrl: '/products/pin-1-1065031011898756202.jpg',
      categoryId: cat1.id,
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: uid('demo-prod'),
      merchantId,
      name: isAr ? 'ساعة يد كلاسيك سمارت' : 'Classic Minimal Smart Watch',
      barcode: '622100001003',
      price: 2290,
      stocks: 24,
      description: isAr
        ? 'شاشة AMOLED مقاومة للماء مع متابعة النشاط اليومي.'
        : 'AMOLED display, water resistant with daily fitness tracking.',
      imageUrl: '/products/pin-3-411938697254659023.jpg',
      categoryId: cat2.id,
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: uid('demo-prod'),
      merchantId,
      name: isAr ? 'عطر سيجنتشر أو دو بارفان' : 'Signature Eau de Parfum 100ml',
      barcode: '622100001004',
      price: 1180,
      stocks: 55,
      description: isAr
        ? 'ثبات طويل برائحة فاخرة مناسبة لكل الأوقات.'
        : 'Long-lasting refined woody & citrus fragrance notes.',
      imageUrl: '/products/pin-4-682787993446159469.jpg',
      categoryId: cat3.id,
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: uid('demo-prod'),
      merchantId,
      name: isAr ? 'حقيبة ظهر عملية مقاومة للماء' : 'Everyday Waterproof Backpack',
      barcode: '622100001005',
      price: 890,
      stocks: 31,
      description: isAr
        ? 'جيب مبطن للابتوب 16 بوصة وتصميم أنيق عملي.'
        : 'Padded 16" laptop sleeve with minimalist matte finish.',
      imageUrl: '/products/pin-5-466685580172185109.jpg',
      categoryId: cat2.id,
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: uid('demo-prod'),
      merchantId,
      name: isAr ? 'نظارة شمس بولارايزد UV400' : 'Polarized Matte Sunglasses',
      barcode: '622100001006',
      price: 620,
      stocks: 64,
      description: isAr
        ? 'حماية كاملة من الأشعة فوق البنفسجية بإطار خفيف.'
        : 'Full UV400 polarized lens protection with ultra-light frame.',
      imageUrl: '/products/pin-6-23222372051218367.jpg',
      categoryId: cat3.id,
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  return { categories: [cat1, cat2, cat3], products }
}

/**
 * Creates a brand-new 24-hour 100% local Merchant Demo sandbox in localStorage.
 * ZERO requests are sent to the backend database.
 */
export function createLocalDemoSession(input: LocalDemoRegistrationInput): LocalDemoState {
  const now = Date.now()
  const nowIso = new Date(now).toISOString()
  const expiresAt = now + LOCAL_DEMO_DURATION_MS
  const isAr = Boolean(input.isAr)

  const merchantId = uid('demo-merchant')
  const ownerId = uid('demo-user')
  const cashierId = uid('demo-cashier')
  const token = `${LOCAL_DEMO_TOKEN_PREFIX}${merchantId}`

  const cleanLogo = input.storeLogo?.trim() || undefined

  const merchant: Merchant = {
    id: merchantId,
    name: input.storeName.trim(),
    logo: cleanLogo,
    email: input.email.trim(),
    phone: input.phone.trim(),
    address: input.address.trim() || (isAr ? 'القاهرة، مصر' : 'Cairo, Egypt'),
    merchantTypeId: 'type-1',
    businessType: input.businessType.trim() || 'Retail Store',
    currencyId: 'curr-egp',
    status: 'Active',
    features: { ...DEFAULT_MERCHANT_FEATURES },
    createdAt: nowIso,
    updatedAt: nowIso,
  }

  const branchCount = Math.min(5, Math.max(1, Number(input.branchesCount) || 1))
  const branches: Branch[] = Array.from({ length: branchCount }).map((_, idx) => ({
    id: uid(`demo-branch-${idx + 1}`),
    merchantId,
    name:
      idx === 0
        ? isAr
          ? `${merchant.name} — الفرع الرئيسي`
          : `${merchant.name} — Main Branch`
        : isAr
          ? `${merchant.name} — فرع ${idx + 1}`
          : `${merchant.name} — Branch ${idx + 1}`,
    address: merchant.address,
    qrToken: `demo-qr-${merchantId.slice(-6)}-${idx + 1}`,
    qrStatus: 'Active',
    createdAt: nowIso,
    updatedAt: nowIso,
  }))

  const mainBranch = branches[0]

  const ownerUser: User = {
    id: ownerId,
    email: merchant.email,
    username: merchant.email.split('@')[0] || 'merchant',
    name: input.ownerName.trim() || merchant.name,
    role: 'MERCHANT_MANAGER',
    merchantId,
    branchId: mainBranch.id,
    pin: '1234',
    status: 'Active',
    createdAt: nowIso,
  }

  const cashierUser: User = {
    id: cashierId,
    email: `cashier@${merchant.email.split('@')[1] || 'demo.store'}`,
    username: 'cashier1',
    name: isAr ? 'أحمد الكاشير (PIN: 1234)' : 'Ahmed Cashier (PIN: 1234)',
    role: 'CASHIER',
    merchantId,
    branchId: mainBranch.id,
    pin: '1234',
    status: 'Active',
    permissions: {
      'dashboard.view': true,
      'branches.view': true,
      'branches.manage': false,
      'products.view': true,
      'products.create': false,
      'products.edit': false,
      'products.delete': false,
      'categories.manage': false,
      'excel.import': false,
      'excel.bulk_edit': false,
      'excel.bulk_delete': false,
      'invoices.view': true,
      'invoices.issue': true,
      'invoices.design': false,
      'fees.manage': false,
      'staff.manage': false,
      'reports.view': false,
    },
    createdAt: nowIso,
  }

  const { categories, products } = buildStarterCatalog(
    merchantId,
    mainBranch.id,
    merchant.businessType || '',
    isAr,
    nowIso
  )

  const offers: Offer[] = [
    {
      id: uid('demo-offer'),
      merchantId,
      title: isAr ? 'عرض الافتتاح 15%' : 'Welcome Offer -15%',
      description: isAr
        ? 'خصم تلقائي يظهر للعميل في السكانر وعلى شاشة الكاشير.'
        : 'Automatic discount synced to POS & customer price scanner.',
      discountType: 'PERCENTAGE',
      discountValue: 15,
      productIds: [products[0].id, products[1].id],
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  const fees: Fee[] = [
    {
      id: uid('demo-fee'),
      name: isAr ? 'ضريبة القيمة المضافة' : 'VAT 14%',
      type: 'PERCENTAGE',
      value: 14,
      description: isAr
        ? 'تُطبق تلقائياً على الفاتورة ويمكن تعديلها أو إيقافها في أي وقت.'
        : 'Auto-applied on POS checkout — toggle or customize anytime.',
      status: 'Active',
      merchantId,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString()
  const threeHoursAgo = new Date(now - 3 * 60 * 60 * 1000).toISOString()
  const fiveHoursAgo = new Date(now - 5 * 60 * 60 * 1000).toISOString()

  const clients: Client[] = [
    {
      id: uid('demo-client'),
      merchantId,
      merchant: { id: merchantId, name: merchant.name },
      name: isAr ? 'سارة محمود' : 'Sara Mahmoud',
      phone: '+201001234567',
      whatsappName: isAr ? 'سارة محمود' : 'Sara Mahmoud',
      notes: isAr ? 'عميلة مميزة — استلمت فاتورتها على واتساب' : 'VIP client — WhatsApp receipt',
      totalOrders: 3,
      totalSpent: 4120,
      lastOrderAt: oneHourAgo,
      createdAt: fiveHoursAgo,
      updatedAt: oneHourAgo,
    },
    {
      id: uid('demo-client'),
      merchantId,
      merchant: { id: merchantId, name: merchant.name },
      name: isAr ? 'عمر طارق' : 'Omar Tarek',
      phone: '+201119876543',
      whatsappName: isAr ? 'عمر طارق' : 'Omar Tarek',
      notes: isAr ? 'يفضل الدفع إنستاباي' : 'Prefers InstaPay checkout',
      totalOrders: 2,
      totalSpent: 2630,
      lastOrderAt: threeHoursAgo,
      createdAt: fiveHoursAgo,
      updatedAt: threeHoursAgo,
    },
    {
      id: uid('demo-client'),
      merchantId,
      merchant: { id: merchantId, name: merchant.name },
      name: isAr ? 'ندى خالد' : 'Nada Khaled',
      phone: '+201223344556',
      whatsappName: isAr ? 'ندى خالد' : 'Nada Khaled',
      notes: '',
      totalOrders: 1,
      totalSpent: 1572.5,
      lastOrderAt: fiveHoursAgo,
      createdAt: fiveHoursAgo,
      updatedAt: fiveHoursAgo,
    },
  ]

  const inv1Id = uid('demo-inv')
  const inv2Id = uid('demo-inv')
  const inv3Id = uid('demo-inv')

  const invoices: Invoice[] = [
    {
      id: inv1Id,
      invoiceNumber: 'DEMO-2026-0003',
      merchantId,
      merchant: { id: merchantId, name: merchant.name, logo: cleanLogo || null },
      branchId: mainBranch.id,
      branch: { id: mainBranch.id, name: mainBranch.name, address: mainBranch.address },
      customerName: clients[0].name,
      customerPhone: clients[0].phone,
      paymentMethod: 'INSTAPAY',
      status: 'PAID',
      subtotal: 1850,
      discountTotal: 277.5,
      taxTotal: 220.15,
      feesTotal: 0,
      grandTotal: 1792.65,
      items: [
        {
          id: uid('demo-item'),
          invoiceId: inv1Id,
          productId: products[0].id,
          productName: products[0].name,
          barcode: products[0].barcode,
          quantity: 1,
          returnedQty: 0,
          unitPrice: 1572.5,
          totalPrice: 1572.5,
          createdAt: oneHourAgo,
        },
      ],
      issuedAt: oneHourAgo,
      createdAt: oneHourAgo,
      updatedAt: oneHourAgo,
    },
    {
      id: inv2Id,
      invoiceNumber: 'DEMO-2026-0002',
      merchantId,
      merchant: { id: merchantId, name: merchant.name, logo: cleanLogo || null },
      branchId: mainBranch.id,
      branch: { id: mainBranch.id, name: mainBranch.name, address: mainBranch.address },
      customerName: clients[1].name,
      customerPhone: clients[1].phone,
      paymentMethod: 'CARD',
      status: 'PAID',
      subtotal: 2290,
      discountTotal: 0,
      taxTotal: 320.6,
      feesTotal: 0,
      grandTotal: 2610.6,
      items: [
        {
          id: uid('demo-item'),
          invoiceId: inv2Id,
          productId: products[2].id,
          productName: products[2].name,
          barcode: products[2].barcode,
          quantity: 1,
          returnedQty: 0,
          unitPrice: 2290,
          totalPrice: 2290,
          createdAt: threeHoursAgo,
        },
      ],
      issuedAt: threeHoursAgo,
      createdAt: threeHoursAgo,
      updatedAt: threeHoursAgo,
    },
    {
      id: inv3Id,
      invoiceNumber: 'DEMO-2026-0001',
      merchantId,
      merchant: { id: merchantId, name: merchant.name, logo: cleanLogo || null },
      branchId: mainBranch.id,
      branch: { id: mainBranch.id, name: mainBranch.name, address: mainBranch.address },
      customerName: clients[2].name,
      customerPhone: clients[2].phone,
      paymentMethod: 'CASH',
      status: 'PAID',
      subtotal: 1800,
      discountTotal: 0,
      taxTotal: 252,
      feesTotal: 0,
      grandTotal: 2052,
      items: [
        {
          id: uid('demo-item'),
          invoiceId: inv3Id,
          productId: products[3].id,
          productName: products[3].name,
          barcode: products[3].barcode,
          quantity: 1,
          returnedQty: 0,
          unitPrice: 1180,
          totalPrice: 1180,
          createdAt: fiveHoursAgo,
        },
        {
          id: uid('demo-item'),
          invoiceId: inv3Id,
          productId: products[5].id,
          productName: products[5].name,
          barcode: products[5].barcode,
          quantity: 1,
          returnedQty: 0,
          unitPrice: 620,
          totalPrice: 620,
          createdAt: fiveHoursAgo,
        },
      ],
      issuedAt: fiveHoursAgo,
      createdAt: fiveHoursAgo,
      updatedAt: fiveHoursAgo,
    },
  ]

  const invoiceTemplate: InvoiceTemplate = {
    id: uid('demo-tpl'),
    merchantId,
    templateName: isAr ? 'التصميم الافتراضي' : 'Default Branded Receipt',
    layoutStyle: 'MODERN',
    primaryColor: '#111111',
    accentColor: '#00D632',
    businessName: merchant.name,
    logoUrl: cleanLogo || null,
    showLogo: true,
    taxNumber: '310-482-901',
    commercialReg: 'CR-88412',
    headerNotice: isAr ? 'فاتورة رقمية صديقة للبيئة 100% بدون ورق' : '100% Paperless Digital Receipt',
    footerNotice: isAr
      ? 'شكراً لتسوقك معنا! يمكنك الاسترجاع خلال 14 يوماً بهذه الفاتورة الرقمية.'
      : 'Thank you for shopping with us! 14-day easy returns with this digital receipt.',
    showQrCode: true,
    showTaxDetails: true,
    showBranchInfo: true,
    showCashierName: true,
    paperSize: '80MM',
    returnPolicyDays: 14,
    allowPartialReturn: true,
    returnPolicyNotes: isAr
      ? 'الاستبدال والاسترجاع خلال 14 يوماً بحالة الشراء.'
      : 'Exchanges and returns accepted within 14 days in original condition.',
    createdAt: nowIso,
    updatedAt: nowIso,
  }

  const returnPolicy: ReturnPolicy = {
    merchantId,
    returnPolicyDays: 14,
    allowPartialReturn: true,
    returnPolicyNotes: invoiceTemplate.returnPolicyNotes,
    requireManagerPin: true,
    isDefaultPin: true,
    managerPin: '1234',
  }

  const state: LocalDemoState = {
    version: 1,
    active: true,
    startedAt: now,
    expiresAt,
    token,
    merchantId,
    userId: ownerId,
    merchant,
    branches,
    users: [ownerUser, cashierUser],
    categories,
    products,
    offers,
    fees,
    clients,
    invoices,
    invoiceTemplate,
    returnPolicy,
    heldOrders: [],
    serviceCategories: [],
    serviceItems: [],
    subServices: [],
    productAddons: [],
    auditLogs: [
      {
        id: uid('demo-log'),
        actorUserId: ownerId,
        actorEmail: ownerUser.email,
        actionType: 'DEMO_STARTED',
        entityType: 'Merchant',
        entityId: merchantId,
        newValues: {
          details: isAr
            ? `تم تشغيل تجربة ديمو محلية لمدة 24 ساعة لمتجر ${merchant.name}`
            : `Started 24-hour local demo sandbox for ${merchant.name}`,
        },
        createdAt: nowIso,
      },
    ],
    scanCount: 48,
    whatsappConnected: true,
    whatsappPhone: merchant.phone || '+201000000000',
    aiConfig: {
      provider: 'FREE_POLLINATIONS',
      model: 'local-demo-copilot',
      hasApiKey: false,
      updatedAt: nowIso,
    },
  }

  saveLocalDemoState(state)

  // Activate auth session locally (strictly expires after 24 hours)
  try {
    window.localStorage.setItem('saas_auth_token', token)
    window.sessionStorage.removeItem('pos_auth_token')
    window.sessionStorage.removeItem('pos_standalone_lock_merchant_id')
  } catch {}

  const { auth } = useAuthStore.getState()
  auth.setUser({
    accountNo: ownerId,
    email: ownerUser.email,
    role: ['MERCHANT_MANAGER'],
    exp: expiresAt,
  })
  auth.setAccessToken(token)

  return state
}

function parseBody(options?: RequestInit): any {
  if (!options?.body || typeof options.body !== 'string') return {}
  try {
    return JSON.parse(options.body)
  } catch {
    return {}
  }
}

/**
 * Intercepts ALL API requests during Local 24-Hour Demo Mode so 0 requests ever hit our real backend DB.
 */
export async function handleLocalDemoApiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const state = getLocalDemoState()
  if (!state || Date.now() >= state.expiresAt) {
    clearLocalDemoSession()
    throw new Error('Your 24-hour Free Demo session has expired.')
  }

  const method = (options.method || 'GET').toUpperCase()
  const [rawPath, queryStr = ''] = endpoint.split('?')
  const path = rawPath.replace(/\/+$/, '') || '/'
  const params = new URLSearchParams(queryStr)
  const body = parseBody(options)
  const nowIso = new Date().toISOString()

  // ── Health ──
  if (path === '/health/db') {
    return { ok: true, db: 'local-demo-24h', timestamp: nowIso } as T
  }

  // ── Auth ──
  if (path === '/auth/me') {
    return { user: state.users[0] } as T
  }
  if (path === '/auth/switch-demo-user' && method === 'POST') {
    const found = state.users.find((u) => u.id === body.userId) || state.users[0]
    return { token: state.token, user: found } as T
  }

  // ── Users / Staff ──
  if (path === '/users') {
    if (method === 'GET') return state.users as T
    if (method === 'POST') {
      const created: User = {
        id: uid('demo-user'),
        email: body.email || `staff-${Date.now().toString(36)}@demo.local`,
        username: body.username || body.email?.split('@')[0] || 'staff',
        name: body.name || 'Store Staff',
        role: body.role || 'CASHIER',
        merchantId: state.merchantId,
        branchId: body.branchId || state.branches[0]?.id || null,
        pin: body.pin || '1234',
        status: body.status || 'Active',
        permissions: body.permissions,
        createdAt: nowIso,
      }
      state.users = [...state.users, created]
      pushDemoAuditLog(state, 'CREATE', 'User', `Added staff member ${created.name}`)
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/users/')) {
    const id = decodeURIComponent(path.slice('/users/'.length))
    if (method === 'PUT') {
      state.users = state.users.map((u) => (u.id === id ? { ...u, ...body } : u))
      const updated = state.users.find((u) => u.id === id) || state.users[0]
      pushDemoAuditLog(state, 'UPDATE', 'User', `Updated staff member ${updated.name}`)
      saveLocalDemoState(state)
      return updated as T
    }
    if (method === 'DELETE') {
      state.users = state.users.filter((u) => u.id !== id)
      pushDemoAuditLog(state, 'DELETE', 'User', `Removed staff member ${id}`)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }

  // ── Merchants ──
  if (path === '/merchants') {
    if (method === 'GET') return [state.merchant] as T
  }
  if (path.startsWith('/merchants/')) {
    if (method === 'GET') return state.merchant as T
    if (method === 'PUT') {
      state.merchant = {
        ...state.merchant,
        ...body,
        features: { ...DEFAULT_MERCHANT_FEATURES, ...(body.features || {}) },
        updatedAt: nowIso,
      }
      pushDemoAuditLog(state, 'UPDATE', 'Merchant', `Updated store profile ${state.merchant.name}`)
      saveLocalDemoState(state)
      return state.merchant as T
    }
  }

  // ── Branches ──
  if (path === '/branches') {
    if (method === 'GET') return state.branches as T
    if (method === 'POST') {
      const created: Branch = {
        id: uid('demo-branch'),
        merchantId: state.merchantId,
        name: body.name || 'New Branch',
        address: body.address || state.merchant.address,
        imageUrl: body.imageUrl,
        qrToken: `demo-qr-${Date.now().toString(36)}`,
        qrStatus: 'Active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.branches = [...state.branches, created]
      pushDemoAuditLog(state, 'CREATE', 'Branch', `Created branch ${created.name}`)
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/branches/')) {
    const rest = path.slice('/branches/'.length)
    if (rest.endsWith('/regenerate-qr') && method === 'POST') {
      const id = decodeURIComponent(rest.replace('/regenerate-qr', ''))
      const existing = state.branches.find((b) => b.id === id)
      const oldToken = existing?.qrToken || ''
      const newToken = `demo-qr-${Date.now().toString(36)}`
      state.branches = state.branches.map((b) =>
        b.id === id ? { ...b, qrToken: newToken, updatedAt: nowIso } : b
      )
      const branch = state.branches.find((b) => b.id === id) || state.branches[0]
      saveLocalDemoState(state)
      return { message: 'QR regenerated', oldToken, newToken, branch } as T
    }
    const id = decodeURIComponent(rest)
    if (method === 'PUT') {
      state.branches = state.branches.map((b) =>
        b.id === id ? { ...b, ...body, updatedAt: nowIso } : b
      )
      const updated = state.branches.find((b) => b.id === id) || state.branches[0]
      saveLocalDemoState(state)
      return updated as T
    }
    if (method === 'DELETE') {
      state.branches = state.branches.filter((b) => b.id !== id)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }

  // ── Categories ──
  if (path === '/categories') {
    if (method === 'GET') {
      const branchId = params.get('branchId')
      const list = branchId
        ? state.categories.filter((c) => !c.branchId || c.branchId === branchId)
        : state.categories
      return list as T
    }
    if (method === 'POST') {
      const created: Category = {
        id: uid('demo-cat'),
        merchantId: state.merchantId,
        name: body.name || 'New Category',
        branchId: body.branchId ?? null,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.categories = [...state.categories, created]
      pushDemoAuditLog(state, 'CREATE', 'Category', `Created category ${created.name}`)
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/categories/')) {
    const id = decodeURIComponent(path.slice('/categories/'.length))
    if (method === 'PUT') {
      state.categories = state.categories.map((c) =>
        c.id === id ? { ...c, ...body, updatedAt: nowIso } : c
      )
      const updated = state.categories.find((c) => c.id === id) || state.categories[0]
      saveLocalDemoState(state)
      return updated as T
    }
    if (method === 'DELETE') {
      state.categories = state.categories.filter((c) => c.id !== id)
      state.products = state.products.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p))
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }

  // ── Products ──
  if (path === '/products') {
    if (method === 'GET') {
      let list = hydrateProducts(state.products, state.offers)
      const search = (params.get('search') || '').trim().toLowerCase()
      const categoryId = params.get('categoryId')
      const status = params.get('status')
      if (search) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            (p.barcode || '').toLowerCase().includes(search)
        )
      }
      if (categoryId) list = list.filter((p) => p.categoryId === categoryId)
      if (status) list = list.filter((p) => p.status === status)
      return list as T
    }
    if (method === 'POST') {
      const created: Product = {
        id: uid('demo-prod'),
        merchantId: state.merchantId,
        name: body.name || 'New Product',
        barcode: body.barcode || `622100${Math.floor(100000 + Math.random() * 900000)}`,
        price: Number(body.price) || 0,
        stocks: body.stocks !== undefined ? Number(body.stocks) : 25,
        description: body.description || '',
        imageUrl: body.imageUrl || '/products/pin-7-1091208184776054418.jpg',
        categoryId: body.categoryId ?? null,
        feeIds: body.feeIds || [],
        status: body.status || 'Active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.products = [created, ...state.products]
      pushDemoAuditLog(state, 'CREATE', 'Product', `Created product ${created.name}`)
      saveLocalDemoState(state)
      return {
        ...created,
        activeOffer: computeProductActiveOffer(created, state.offers),
      } as T
    }
  }
  if (path === '/products/bulk-excel-import' && method === 'POST') {
    const rows: any[] = Array.isArray(body.rows) ? body.rows : []
    let imported = 0
    let updated = 0
    let skipped = 0
    for (const row of rows) {
      const barcode = String(row.barcode || '').trim()
      const existing = barcode ? state.products.find((p) => p.barcode === barcode) : null
      if (existing) {
        const decision = body.duplicateDecisions?.[barcode]
        if (decision === 'skip') {
          skipped++
        } else {
          state.products = state.products.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  name: row.name || p.name,
                  price: row.price !== undefined ? Number(row.price) : p.price,
                  stocks: row.stocks !== undefined ? Number(row.stocks) : p.stocks,
                  updatedAt: nowIso,
                }
              : p
          )
          updated++
        }
      } else {
        state.products.unshift({
          id: uid('demo-prod'),
          merchantId: state.merchantId,
          name: String(row.name || 'Imported Product'),
          barcode: barcode || `622100${Math.floor(100000 + Math.random() * 900000)}`,
          price: Number(row.price) || 0,
          stocks: row.stocks !== undefined ? Number(row.stocks) : 20,
          status: 'Active',
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        imported++
      }
    }
    pushDemoAuditLog(state, 'BULK_IMPORT', 'Product', `Imported ${imported}, updated ${updated}`)
    saveLocalDemoState(state)
    return { imported, updated, skipped } as T
  }
  if (path === '/products/bulk-price' && method === 'POST') {
    let updatedCount = 0
    const { mode, direction, value, categoryId, status } = body
    const numVal = Number(value) || 0
    state.products = state.products.map((p) => {
      if (categoryId && categoryId !== 'all' && p.categoryId !== categoryId) return p
      if (status && status !== 'all' && p.status !== status) return p
      const delta = mode === 'PERCENTAGE' ? (p.price * numVal) / 100 : numVal
      const nextPrice =
        direction === 'DECREASE'
          ? Math.max(0, Number((p.price - delta).toFixed(2)))
          : Number((p.price + delta).toFixed(2))
      updatedCount++
      return { ...p, price: nextPrice, updatedAt: nowIso }
    })
    saveLocalDemoState(state)
    return { updatedCount, products: hydrateProducts(state.products, state.offers) } as T
  }
  if (path.startsWith('/products/')) {
    const id = decodeURIComponent(path.slice('/products/'.length))
    if (method === 'PUT') {
      state.products = state.products.map((p) =>
        p.id === id
          ? {
              ...p,
              ...body,
              price: body.price !== undefined ? Number(body.price) : p.price,
              stocks: body.stocks !== undefined ? Number(body.stocks) : p.stocks,
              updatedAt: nowIso,
            }
          : p
      )
      const updated = state.products.find((p) => p.id === id) || state.products[0]
      pushDemoAuditLog(state, 'UPDATE', 'Product', `Updated product ${updated?.name || id}`)
      saveLocalDemoState(state)
      return {
        ...updated,
        activeOffer: updated ? computeProductActiveOffer(updated, state.offers) : null,
      } as T
    }
    if (method === 'DELETE') {
      state.products = state.products.filter((p) => p.id !== id)
      pushDemoAuditLog(state, 'DELETE', 'Product', `Deleted product ${id}`)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }

  // ── Offers ──
  if (path === '/offers') {
    if (method === 'GET') {
      const isActiveParam = params.get('isActive')
      const list =
        isActiveParam !== null
          ? state.offers.filter((o) => String(o.isActive) === isActiveParam)
          : state.offers
      return list as T
    }
    if (method === 'POST') {
      const created: Offer = {
        id: uid('demo-offer'),
        merchantId: state.merchantId,
        title: body.title || 'New Offer',
        description: body.description || null,
        discountType: body.discountType || 'PERCENTAGE',
        discountValue: Number(body.discountValue) || 10,
        productIds: Array.isArray(body.productIds) ? body.productIds : [],
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.offers = [created, ...state.offers]
      pushDemoAuditLog(state, 'CREATE', 'Offer', `Created offer ${created.title}`)
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/offers/')) {
    const rest = path.slice('/offers/'.length)
    if (rest.endsWith('/toggle') && method === 'PUT') {
      const id = decodeURIComponent(rest.replace('/toggle', ''))
      state.offers = state.offers.map((o) =>
        o.id === id
          ? {
              ...o,
              isActive: body.isActive !== undefined ? Boolean(body.isActive) : !o.isActive,
              updatedAt: nowIso,
            }
          : o
      )
      const updated = state.offers.find((o) => o.id === id) || state.offers[0]
      saveLocalDemoState(state)
      return updated as T
    }
    const id = decodeURIComponent(rest)
    if (method === 'PUT') {
      state.offers = state.offers.map((o) =>
        o.id === id
          ? {
              ...o,
              ...body,
              discountValue:
                body.discountValue !== undefined ? Number(body.discountValue) : o.discountValue,
              updatedAt: nowIso,
            }
          : o
      )
      const updated = state.offers.find((o) => o.id === id) || state.offers[0]
      saveLocalDemoState(state)
      return updated as T
    }
    if (method === 'DELETE') {
      state.offers = state.offers.filter((o) => o.id !== id)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }

  // ── Fees & Taxes ──
  if (path === '/fees') {
    if (method === 'GET') return state.fees as T
    if (method === 'POST') {
      const created: Fee = {
        id: uid('demo-fee'),
        name: body.name || 'Tax / Fee',
        type: body.type || 'PERCENTAGE',
        value: Number(body.value) || 0,
        description: body.description || '',
        status: body.status || 'Active',
        merchantId: state.merchantId,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.fees = [...state.fees, created]
      pushDemoAuditLog(state, 'CREATE', 'Fee', `Created fee ${created.name}`)
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/fees/')) {
    const id = decodeURIComponent(path.slice('/fees/'.length))
    if (method === 'PUT') {
      state.fees = state.fees.map((f) =>
        f.id === id
          ? {
              ...f,
              ...body,
              value: body.value !== undefined ? Number(body.value) : f.value,
              updatedAt: nowIso,
            }
          : f
      )
      const updated = state.fees.find((f) => f.id === id) || state.fees[0]
      saveLocalDemoState(state)
      return updated as T
    }
    if (method === 'DELETE') {
      state.fees = state.fees.filter((f) => f.id !== id)
      saveLocalDemoState(state)
      return { success: true, message: 'Deleted' } as T
    }
  }

  // ── Invoices, Template & Return Policy ──
  if (path === '/invoices/template') {
    if (method === 'GET') return state.invoiceTemplate as T
    if (method === 'PUT') {
      state.invoiceTemplate = { ...state.invoiceTemplate, ...body, updatedAt: nowIso }
      saveLocalDemoState(state)
      return state.invoiceTemplate as T
    }
  }
  if (path === '/invoices/return-policy') {
    if (method === 'GET') return state.returnPolicy as T
    if (method === 'PUT') {
      state.returnPolicy = { ...state.returnPolicy, ...body }
      saveLocalDemoState(state)
      return state.returnPolicy as T
    }
  }
  if (path === '/invoices/verify-return-pin' && method === 'POST') {
    const expected = state.returnPolicy.managerPin || '1234'
    return { valid: String(body.pin || '').trim() === String(expected) } as T
  }
  if (path === '/invoices') {
    if (method === 'GET') {
      let list = [...state.invoices]
      const branchId = params.get('branchId')
      const status = params.get('status')
      const search = (params.get('search') || '').trim().toLowerCase()
      if (branchId && branchId !== 'all') list = list.filter((i) => i.branchId === branchId)
      if (status && status !== 'all') list = list.filter((i) => i.status === status)
      if (search) {
        list = list.filter(
          (i) =>
            i.invoiceNumber.toLowerCase().includes(search) ||
            (i.customerName || '').toLowerCase().includes(search) ||
            (i.customerPhone || '').toLowerCase().includes(search)
        )
      }
      return list as T
    }
    if (method === 'POST') {
      const invId = uid('demo-inv')
      const nextNum = state.invoices.length + 1
      const invoiceNumber =
        body.invoiceNumber || `DEMO-2026-${String(nextNum).padStart(4, '0')}`
      const branch =
        state.branches.find((b) => b.id === body.branchId) || state.branches[0]

      const rawItems: any[] = Array.isArray(body.items) ? body.items : []
      const items: InvoiceItem[] = rawItems.map((it) => {
        const qty = Number(it.quantity) || 1
        const unitPrice = Number(it.unitPrice ?? it.price) || 0
        const totalPrice =
          it.totalPrice !== undefined ? Number(it.totalPrice) : Number((qty * unitPrice).toFixed(2))
        return {
          id: uid('demo-item'),
          invoiceId: invId,
          productId: it.productId || null,
          productName: it.productName || it.name || 'Item',
          barcode: it.barcode || null,
          quantity: qty,
          returnedQty: 0,
          unitPrice,
          totalPrice,
          feeIds: it.feeIds || null,
          createdAt: nowIso,
        }
      })

      // Deduct stock locally
      for (const item of items) {
        if (!item.productId) continue
        state.products = state.products.map((p) =>
          p.id === item.productId
            ? {
                ...p,
                stocks: Math.max(0, (p.stocks ?? 0) - item.quantity),
                updatedAt: nowIso,
              }
            : p
        )
      }

      const subtotal =
        body.subtotal !== undefined
          ? Number(body.subtotal)
          : items.reduce((sum, it) => sum + it.totalPrice, 0)
      const discountTotal = Number(body.discountTotal) || 0
      const taxTotal = Number(body.taxTotal) || 0
      const feesTotal = Number(body.feesTotal) || 0
      const grandTotal =
        body.grandTotal !== undefined
          ? Number(body.grandTotal)
          : Number(Math.max(0, subtotal - discountTotal + taxTotal + feesTotal).toFixed(2))

      const created: Invoice = {
        id: invId,
        invoiceNumber,
        merchantId: state.merchantId,
        merchant: { id: state.merchantId, name: state.merchant.name, logo: state.merchant.logo || null },
        branchId: branch?.id || null,
        branch: branch ? { id: branch.id, name: branch.name, address: branch.address } : undefined,
        customerName: body.customerName || null,
        customerPhone: body.customerPhone || null,
        customerTaxNo: body.customerTaxNo || null,
        paymentMethod: body.paymentMethod || 'CASH',
        status: body.status || 'PAID',
        subtotal,
        taxTotal,
        feesTotal,
        discountTotal,
        grandTotal,
        appliedFees: body.appliedFees || [],
        items,
        notes: body.notes || null,
        issuedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      state.invoices = [created, ...state.invoices]

      // Auto-save customer to local CRM if phone provided
      if (created.customerPhone && created.customerPhone.trim().length >= 6) {
        const phone = created.customerPhone.trim()
        const existingClient = state.clients.find((c) => c.phone === phone)
        if (existingClient) {
          state.clients = state.clients.map((c) =>
            c.id === existingClient.id
              ? {
                  ...c,
                  name: created.customerName || c.name,
                  totalOrders: c.totalOrders + 1,
                  totalSpent: Number((c.totalSpent + created.grandTotal).toFixed(2)),
                  lastOrderAt: nowIso,
                  updatedAt: nowIso,
                }
              : c
          )
        } else {
          state.clients = [
            {
              id: uid('demo-client'),
              merchantId: state.merchantId,
              merchant: { id: state.merchantId, name: state.merchant.name },
              name: created.customerName || null,
              phone,
              whatsappName: created.customerName || null,
              notes: '',
              totalOrders: 1,
              totalSpent: created.grandTotal,
              lastOrderAt: nowIso,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...state.clients,
          ]
        }
      }

      pushDemoAuditLog(
        state,
        'CREATE',
        'Invoice',
        `Issued ${created.invoiceNumber} (${created.grandTotal.toFixed(2)} LE)`
      )
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/invoices/')) {
    const rest = path.slice('/invoices/'.length)
    if (rest.endsWith('/status') && method === 'PUT') {
      const id = decodeURIComponent(rest.replace('/status', ''))
      state.invoices = state.invoices.map((i) =>
        i.id === id ? { ...i, status: body.status || i.status, updatedAt: nowIso } : i
      )
      const updated = state.invoices.find((i) => i.id === id) || state.invoices[0]
      saveLocalDemoState(state)
      return updated as T
    }
    if (rest.endsWith('/return') && method === 'POST') {
      const id = decodeURIComponent(rest.replace('/return', ''))
      const inv = state.invoices.find((i) => i.id === id)
      if (!inv) throw new Error('Invoice not found')
      const returnSpecs: Array<{ itemId: string; quantity: number }> = Array.isArray(body.items)
        ? body.items
        : (inv.items || []).map((it) => ({ itemId: it.id, quantity: it.quantity - (it.returnedQty || 0) }))
      let refundAmount = 0
      const updatedItems = (inv.items || []).map((it) => {
        const spec = returnSpecs.find((r) => r.itemId === it.id)
        if (!spec || spec.quantity <= 0) return it
        const remaining = it.quantity - (it.returnedQty || 0)
        const qtyToReturn = Math.min(remaining, spec.quantity)
        refundAmount += qtyToReturn * it.unitPrice
        if (body.restock !== false && it.productId) {
          state.products = state.products.map((p) =>
            p.id === it.productId ? { ...p, stocks: (p.stocks ?? 0) + qtyToReturn } : p
          )
        }
        return { ...it, returnedQty: (it.returnedQty || 0) + qtyToReturn }
      })
      const isFullReturn = updatedItems.every((it) => (it.returnedQty || 0) >= it.quantity)
      const updatedInv: Invoice = {
        ...inv,
        items: updatedItems,
        status: isFullReturn ? 'REFUNDED' : 'PARTIALLY_RETURNED',
        refundedTotal: Number(((inv.refundedTotal || 0) + refundAmount).toFixed(2)),
        returnReason: body.reason || inv.returnReason || null,
        returnedAt: nowIso,
        updatedAt: nowIso,
      }
      state.invoices = state.invoices.map((i) => (i.id === id ? updatedInv : i))
      pushDemoAuditLog(state, 'RETURN', 'Invoice', `Processed return on ${inv.invoiceNumber}`)
      saveLocalDemoState(state)
      return { invoice: updatedInv, refundAmount, isFullReturn } as T
    }
    const id = decodeURIComponent(rest)
    if (method === 'GET') {
      const inv = state.invoices.find((i) => i.id === id || i.invoiceNumber === id)
      if (!inv) throw new Error('Invoice not found')
      return { ...inv, merchant: state.merchant } as T
    }
    if (method === 'DELETE') {
      state.invoices = state.invoices.filter((i) => i.id !== id)
      saveLocalDemoState(state)
      return { success: true, message: 'Deleted' } as T
    }
  }

  // ── Clients CRM & Bulk WhatsApp ──
  if (path === '/clients/lookup' && method === 'GET') {
    const phone = (params.get('phone') || '').trim()
    const existing = state.clients.find((c) => c.phone.includes(phone) || phone.includes(c.phone)) || null
    return {
      phone,
      name: existing?.name || null,
      existingClient: existing,
      onWhatsApp: true,
      source: existing ? 'crm' : null,
    } as T
  }
  if (path === '/clients/bulk-whatsapp' && method === 'POST') {
    const targets = body.sendToAll
      ? state.clients
      : state.clients.filter((c) => (body.clientIds || []).includes(c.id))
    pushDemoAuditLog(
      state,
      'WHATSAPP_CAMPAIGN',
      'Client',
      `Simulated sending WhatsApp offer to ${targets.length} local demo clients`
    )
    saveLocalDemoState(state)
    return {
      total: targets.length,
      sentCount: targets.length,
      failedCount: 0,
      results: targets.map((c) => ({
        clientId: c.id,
        phone: c.phone,
        name: c.name || null,
        success: true,
      })),
    } as T
  }
  if (path === '/clients') {
    if (method === 'GET') {
      const search = (params.get('search') || '').trim().toLowerCase()
      const list = search
        ? state.clients.filter(
            (c) =>
              (c.name || '').toLowerCase().includes(search) ||
              c.phone.toLowerCase().includes(search)
          )
        : state.clients
      return list as T
    }
    if (method === 'POST') {
      const created: Client = {
        id: uid('demo-client'),
        merchantId: state.merchantId,
        merchant: { id: state.merchantId, name: state.merchant.name },
        name: body.name || null,
        phone: body.phone || '',
        whatsappName: body.name || null,
        notes: body.notes || '',
        totalOrders: 0,
        totalSpent: 0,
        lastOrderAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.clients = [created, ...state.clients]
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/clients/')) {
    const rest = path.slice('/clients/'.length)
    if (rest.endsWith('/lookup-name') && method === 'POST') {
      const id = decodeURIComponent(rest.replace('/lookup-name', ''))
      const client = state.clients.find((c) => c.id === id) || state.clients[0]
      return { found: Boolean(client?.name), name: client?.name || null, onWhatsApp: true, client } as T
    }
    const id = decodeURIComponent(rest)
    if (method === 'PUT') {
      state.clients = state.clients.map((c) =>
        c.id === id ? { ...c, ...body, updatedAt: nowIso } : c
      )
      const updated = state.clients.find((c) => c.id === id) || state.clients[0]
      saveLocalDemoState(state)
      return updated as T
    }
    if (method === 'DELETE') {
      state.clients = state.clients.filter((c) => c.id !== id)
      saveLocalDemoState(state)
      return { success: true } as T
    }
  }

  // ── POS Bootstrap & PIN Login ──
  if (path.startsWith('/pos/bootstrap/')) {
    return {
      merchant: state.merchant,
      branches: state.branches,
      categories: state.categories,
      products: hydrateProducts(state.products, state.offers),
      users: state.users,
      fees: state.fees,
      offers: state.offers,
      invoiceTemplate: state.invoiceTemplate,
      clients: state.clients,
      heldOrders: state.heldOrders,
      serviceCategories: state.serviceCategories,
      serviceItems: state.serviceItems,
      subServices: state.subServices,
    } as T
  }
  if (path === '/pos/pin-login' && method === 'POST') {
    const user = state.users.find((u) => u.id === body.userId)
    if (!user) throw new Error('Cashier not found')
    const expectedPin = user.pin || '1234'
    if (String(body.pin || '').trim() !== String(expectedPin)) {
      throw new Error(`Invalid PIN (Demo PIN is ${expectedPin})`)
    }
    return { token: state.token, user } as T
  }

  // ── Held Orders ──
  if (path === '/held-orders') {
    if (method === 'GET') return state.heldOrders as T
    if (method === 'POST') {
      const created = {
        id: uid('demo-held'),
        ...body,
        createdAt: nowIso,
      }
      state.heldOrders = [created, ...state.heldOrders]
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/held-orders/') && method === 'DELETE') {
    const id = decodeURIComponent(path.slice('/held-orders/'.length))
    state.heldOrders = state.heldOrders.filter((h) => h.id !== id)
    saveLocalDemoState(state)
    return { success: true, id } as T
  }

  // ── Services & Add-ons ──
  if (path === '/services/categories') {
    if (method === 'GET') return state.serviceCategories as T
    if (method === 'POST') {
      const created: ServiceCategory = {
        id: uid('demo-scat'),
        name: body.name || 'Service Category',
        description: body.description || '',
        branchId: body.branchId ?? null,
        status: body.status || 'Active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.serviceCategories = [...state.serviceCategories, created]
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/services/categories/')) {
    const id = decodeURIComponent(path.slice('/services/categories/'.length))
    if (method === 'PUT') {
      state.serviceCategories = state.serviceCategories.map((c) =>
        c.id === id ? { ...c, ...body, updatedAt: nowIso } : c
      )
      saveLocalDemoState(state)
      return (state.serviceCategories.find((c) => c.id === id) || {}) as T
    }
    if (method === 'DELETE') {
      state.serviceCategories = state.serviceCategories.filter((c) => c.id !== id)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }
  if (path === '/services/sub-services') {
    if (method === 'GET') return state.subServices as T
    if (method === 'POST') {
      const created: SubService = {
        id: uid('demo-sub'),
        serviceId: body.serviceId || '',
        name: body.name || 'Sub Service',
        description: body.description || '',
        additionalPrice: Number(body.additionalPrice ?? body.price) || 0,
        status: body.status || 'Active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.subServices = [...state.subServices, created]
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/services/sub-services/')) {
    const id = decodeURIComponent(path.slice('/services/sub-services/'.length))
    if (method === 'PUT') {
      state.subServices = state.subServices.map((s) =>
        s.id === id ? { ...s, ...body, updatedAt: nowIso } : s
      )
      saveLocalDemoState(state)
      return (state.subServices.find((s) => s.id === id) || {}) as T
    }
    if (method === 'DELETE') {
      state.subServices = state.subServices.filter((s) => s.id !== id)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }
  if (path === '/services/add-ons') {
    if (method === 'GET') return state.productAddons as T
    if (method === 'POST') {
      const created: ProductAddon = {
        id: uid('demo-addon'),
        name: body.name || 'Add-on',
        price: Number(body.price) || 0,
        status: body.status || 'Active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.productAddons = [...state.productAddons, created]
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/services/add-ons/')) {
    const id = decodeURIComponent(path.slice('/services/add-ons/'.length))
    if (method === 'PUT') {
      state.productAddons = state.productAddons.map((a) =>
        a.id === id ? { ...a, ...body, updatedAt: nowIso } : a
      )
      saveLocalDemoState(state)
      return (state.productAddons.find((a) => a.id === id) || {}) as T
    }
    if (method === 'DELETE') {
      state.productAddons = state.productAddons.filter((a) => a.id !== id)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }
  if (path === '/services') {
    if (method === 'GET') return state.serviceItems as T
    if (method === 'POST') {
      const created: ServiceItem = {
        id: uid('demo-svc'),
        categoryId: body.categoryId || '',
        name: body.name || 'Service',
        description: body.description || '',
        basePrice: Number(body.basePrice) || 0,
        durationMinutes: body.durationMinutes ? Number(body.durationMinutes) : 30,
        status: body.status || 'Active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      state.serviceItems = [...state.serviceItems, created]
      saveLocalDemoState(state)
      return created as T
    }
  }
  if (path.startsWith('/services/')) {
    const id = decodeURIComponent(path.slice('/services/'.length))
    if (method === 'PUT') {
      state.serviceItems = state.serviceItems.map((s) =>
        s.id === id ? { ...s, ...body, updatedAt: nowIso } : s
      )
      saveLocalDemoState(state)
      return (state.serviceItems.find((s) => s.id === id) || {}) as T
    }
    if (method === 'DELETE') {
      state.serviceItems = state.serviceItems.filter((s) => s.id !== id)
      saveLocalDemoState(state)
      return { message: 'Deleted' } as T
    }
  }

  // ── Reports & Audit Logs ──
  if (path === '/reports/analytics') {
    return {
      kpis: {
        totalScans: state.scanCount,
        totalMerchants: 1,
        totalBranches: state.branches.length,
        totalProducts: state.products.length,
        totalLogs: state.auditLogs.length,
      },
      scanTrendsData: [
        { day: 'Sat', scans: 12 },
        { day: 'Sun', scans: 18 },
        { day: 'Mon', scans: 24 },
        { day: 'Tue', scans: 20 },
        { day: 'Wed', scans: 31 },
        { day: 'Thu', scans: 39 },
        { day: 'Fri', scans: state.scanCount },
      ],
      merchantChartData: [
        {
          name: state.merchant.name,
          branches: state.branches.length,
          products: state.products.length,
        },
      ],
    } as T
  }
  if (path === '/reports/audit-logs') {
    return state.auditLogs as T
  }

  // ── Scan Endpoints (Local) ──
  if (path.startsWith('/scan/branch/')) {
    const qrToken = decodeURIComponent(path.slice('/scan/branch/'.length))
    const branch = state.branches.find((b) => b.qrToken === qrToken) || state.branches[0]
    return {
      branchId: branch.id,
      branchName: branch.name,
      address: branch.address,
      merchantId: state.merchantId,
      merchantName: state.merchant.name,
      merchantLogo: state.merchant.logo || null,
    } as T
  }
  if (path === '/scan/lookup' && method === 'POST') {
    const code = String(body.barcode || '').trim()
    const found = hydrateProducts(state.products, state.offers).find((p) => p.barcode === code)
    if (!found) throw new Error('Product not found in demo catalog')
    state.scanCount += 1
    saveLocalDemoState(state)
    return found as T
  }

  // ── WhatsApp Demo Simulation (Never hits real Baileys) ──
  if (path === '/whatsapp/status') {
    return {
      status: state.whatsappConnected ? 'connected' : 'disconnected',
      qrDataUrl: null,
      phoneNumber: state.whatsappPhone || state.merchant.phone,
      name: `${state.merchant.name} (Demo)`,
      lastError: null,
    } as T
  }
  if (path === '/whatsapp/connect' && method === 'POST') {
    state.whatsappConnected = true
    saveLocalDemoState(state)
    return {
      status: 'connected',
      qrDataUrl: null,
      phoneNumber: state.whatsappPhone || state.merchant.phone,
      name: `${state.merchant.name} (Demo)`,
      lastError: null,
    } as T
  }
  if (path === '/whatsapp/disconnect' && method === 'POST') {
    state.whatsappConnected = false
    saveLocalDemoState(state)
    return { success: true } as T
  }
  if ((path === '/whatsapp/send' || path === '/whatsapp/send-document') && method === 'POST') {
    pushDemoAuditLog(
      state,
      'WHATSAPP_DEMO',
      'WhatsApp',
      `Simulated sending WhatsApp ${path.endsWith('document') ? 'PDF receipt' : 'message'} to ${body.phone || 'client'}`
    )
    saveLocalDemoState(state)
    return {
      success: true,
      messageId: uid('demo-wa-msg'),
      to: body.phone || '',
    } as T
  }

  // ── AI Copilot (Computed Live from Local Demo Data) ──
  if (path === '/ai/config') {
    if (method === 'GET') return state.aiConfig as T
    if (method === 'PUT') {
      state.aiConfig = { ...state.aiConfig, ...body, updatedAt: nowIso }
      saveLocalDemoState(state)
      return state.aiConfig as T
    }
  }
  if (path === '/ai/summary') {
    const totalRevenue = state.invoices
      .filter((i) => i.status === 'PAID' || i.status === 'PARTIALLY_RETURNED')
      .reduce((sum, i) => sum + i.grandTotal, 0)
    const lowStockCount = state.products.filter((p) => (p.stocks ?? 0) <= 10).length
    return {
      scope: state.merchant.name,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      todayRevenue: Number(totalRevenue.toFixed(2)),
      invoiceCount: state.invoices.length,
      productsCount: state.products.length,
      lowStockCount,
      branchesCount: state.branches.length,
      activeOffersCount: state.offers.filter((o) => o.isActive).length,
      totalScans: state.scanCount,
      generatedAt: nowIso,
    } as T
  }
  if (path === '/ai/chat' && method === 'POST') {
    const totalRevenue = state.invoices.reduce((sum, i) => sum + i.grandTotal, 0)
    const activeOffers = state.offers.filter((o) => o.isActive).length
    const isArabicMsg = /[\u0600-\u06FF]/.test(String(body.message || ''))
    const reply = isArabicMsg
      ? `ملخص متجر **${state.merchant.name}** (بيانات الديمو المحلية):\n• إجمالي المبيعات: **${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })} ج.م** عبر **${state.invoices.length}** فواتير.\n• عدد المنتجات: **${state.products.length}** منتج في **${state.branches.length}** فرع.\n• العروض الفعّالة حالياً: **${activeOffers}** عرض، وعدد العملاء المسجلين في CRM: **${state.clients.length}**.`
      : `Live snapshot for **${state.merchant.name}** (Local Demo Sandbox):\n• Total Revenue: **${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })} LE** across **${state.invoices.length}** invoices.\n• Active Catalog: **${state.products.length}** products across **${state.branches.length}** branch(es).\n• Active Offers: **${activeOffers}**, CRM Clients: **${state.clients.length}**.`
    return {
      reply,
      providerUsed: 'LOCAL_DEMO',
      modelUsed: 'green-scan-demo-copilot',
      fallbackUsed: false,
      kpis: [
        { label: isArabicMsg ? 'إجمالي المبيعات' : 'Total Revenue', value: `${totalRevenue.toFixed(2)} LE` },
        { label: isArabicMsg ? 'الفواتير' : 'Invoices', value: String(state.invoices.length) },
        { label: isArabicMsg ? 'المنتجات' : 'Products', value: String(state.products.length) },
      ],
      suggestions: isArabicMsg
        ? ['ما هي أفضل المنتجات مبيعاً؟', 'كم عدد الفواتير اليوم؟', 'تحليل العروض الفعالة']
        : ['Show today revenue', 'Check active offers', 'Review low stock items'],
      generatedAt: nowIso,
    } as T
  }

  // Safe local fallback — NEVER leak demo requests to backend
  return (method === 'GET' ? [] : { success: true }) as T
}
