import type { Fee, Merchant, Offer, Product, ProductActiveOffer } from '@/types/saas'
import type { POSCartItem } from '../types'

export interface AppliedFeeBreakdown {
  id: string
  name: string
  type: 'PERCENTAGE' | 'FIXED'
  value: number
  amount: number
  isTax: boolean
}

export interface ItemDiscountMeta {
  originalUnitPrice: number
  discountedUnitPrice: number
  discountPerUnit: number
  lineDiscountTotal: number
  offerId: string
  offerTitle: string
  discountType: 'PERCENTAGE' | 'FIXED'
  discountValue: number
}

export interface PricedCartItem {
  item: POSCartItem
  originalUnitPrice: number
  discountedUnitPrice: number
  discountPerUnit: number
  originalLineTotal: number
  lineDiscountTotal: number
  netLineTotal: number
  activeOffer: ProductActiveOffer | null
}

export interface PosTotalsResult {
  items: PricedCartItem[]
  itemMap: Record<string, PricedCartItem>
  grossSubtotal: number
  discountTotal: number
  netSubtotal: number
  feeBreakdowns: AppliedFeeBreakdown[]
  taxTotal: number
  feesTotal: number
  totalCharges: number
  grandTotal: number
}

export interface ParsedInvoiceMeta {
  fees: AppliedFeeBreakdown[]
  itemDiscounts: Record<string, ItemDiscountMeta>
}

export function round2(val: number): number {
  if (!Number.isFinite(val)) return 0
  return Math.round((val + Number.EPSILON) * 100) / 100
}

export function isTaxFee(fee: Pick<Fee, 'name'>): boolean {
  const lower = String(fee.name || '').toLowerCase()
  return (
    lower.includes('vat') ||
    lower.includes('tax') ||
    lower.includes('ضريب') ||
    lower.includes('قيمة مضافة') ||
    lower.includes('ق.م')
  )
}

/**
 * Resolves the best active Dashboard offer for a given product.
 * Matches backend scan.routes.ts logic (lowest discounted price wins).
 */
export function resolveProductActiveOffer(
  product: Product,
  offers: Offer[] = []
): ProductActiveOffer | null {
  if (!product || product.id.startsWith('svc-')) return null

  const basePrice = Number(product.price) || 0
  if (basePrice <= 0) return null

  const matchingOffers = (offers || []).filter(
    (o) =>
      o &&
      o.isActive &&
      (!o.merchantId || o.merchantId === product.merchantId) &&
      Array.isArray(o.productIds) &&
      o.productIds.includes(product.id)
  )

  if (matchingOffers.length === 0) {
    // Only trust pre-computed activeOffer when offers array wasn't loaded at all
    if ((!offers || offers.length === 0) && product.activeOffer) {
      return product.activeOffer
    }
    return null
  }

  let best: ProductActiveOffer | null = null

  for (const offer of matchingOffers) {
    const val = Number(offer.discountValue) || 0
    if (val <= 0) continue

    const rawDiscounted =
      offer.discountType === 'PERCENTAGE'
        ? basePrice * (1 - val / 100)
        : basePrice - val

    const discountedPrice = Math.max(0, round2(rawDiscounted))
    const discountPercent =
      basePrice > 0
        ? Math.min(100, Math.round(((basePrice - discountedPrice) / basePrice) * 100))
        : 0

    if (!best || discountedPrice < best.discountedPrice) {
      best = {
        id: offer.id,
        title: offer.title,
        description: offer.description,
        discountType: offer.discountType,
        discountValue: val,
        originalPrice: basePrice,
        discountedPrice,
        discountPercent,
      }
    }
  }

  return best
}

/**
 * Returns active Dashboard Fees & Taxes applicable to a merchant's POS orders.
 * - Explicitly merchant-scoped active fees always apply.
 * - Global (merchantId == null) active fees apply only when merchant.features.fees !== false.
 * - Inactive fees or zero-value fees are never applied.
 */
export function getApplicableMerchantFees(
  merchant: Merchant | null | undefined,
  fees: Fee[] = []
): Fee[] {
  if (!merchant || !Array.isArray(fees) || fees.length === 0) return []
  const allowGlobalFees = merchant.features?.fees !== false

  return fees.filter((f) => {
    if (!f || f.status !== 'Active') return false
    const val = Number(f.value) || 0
    if (val <= 0) return false
    if (f.merchantId) {
      return f.merchantId === merchant.id
    }
    return allowGlobalFees
  })
}

/**
 * Unified POS pricing engine:
 * 1. Per-item discounts come exclusively from active Dashboard Offers (applied BEFORE tax).
 * 2. Taxes & Fees come exclusively from active Dashboard Fees (applied AT THE END on net total).
 */
export function calculatePosTotals(
  cartItems: POSCartItem[],
  offers: Offer[],
  fees: Fee[],
  merchant: Merchant | null | undefined
): PosTotalsResult {
  const pricedItems: PricedCartItem[] = []
  const itemMap: Record<string, PricedCartItem> = {}

  let grossSubtotal = 0
  let discountTotal = 0
  let netSubtotal = 0

  for (const item of cartItems) {
    const isService = item.product.id.startsWith('svc-')
    const originalUnitPrice = isService
      ? round2(Number(item.unitPrice) || Number(item.product.price) || 0)
      : round2(Number(item.product.price) || Number(item.unitPrice) || 0)

    const activeOffer = isService ? null : resolveProductActiveOffer(item.product, offers)
    const discountedUnitPrice = activeOffer ? activeOffer.discountedPrice : originalUnitPrice
    const discountPerUnit = round2(Math.max(0, originalUnitPrice - discountedUnitPrice))
    const originalLineTotal = round2(originalUnitPrice * item.quantity)
    const netLineTotal = round2(discountedUnitPrice * item.quantity)
    const lineDiscountTotal = round2(Math.max(0, originalLineTotal - netLineTotal))

    grossSubtotal += originalLineTotal
    discountTotal += lineDiscountTotal
    netSubtotal += netLineTotal

    const priced: PricedCartItem = {
      item,
      originalUnitPrice,
      discountedUnitPrice,
      discountPerUnit,
      originalLineTotal,
      lineDiscountTotal,
      netLineTotal,
      activeOffer,
    }
    pricedItems.push(priced)
    itemMap[item.product.id] = priced
  }

  grossSubtotal = round2(grossSubtotal)
  discountTotal = round2(discountTotal)
  netSubtotal = round2(netSubtotal)

  const applicableFees = cartItems.length > 0 ? getApplicableMerchantFees(merchant, fees) : []
  const feeBreakdowns: AppliedFeeBreakdown[] = []
  let taxTotal = 0
  let feesTotal = 0

  for (const fee of applicableFees) {
    const val = Number(fee.value) || 0
    const amount =
      fee.type === 'PERCENTAGE'
        ? round2(netSubtotal * (val / 100))
        : round2(val)

    const taxFlag = isTaxFee(fee)
    feeBreakdowns.push({
      id: fee.id,
      name: fee.name,
      type: fee.type === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
      value: val,
      amount,
      isTax: taxFlag,
    })

    if (taxFlag) {
      taxTotal += amount
    } else {
      feesTotal += amount
    }
  }

  taxTotal = round2(taxTotal)
  feesTotal = round2(feesTotal)
  const totalCharges = round2(taxTotal + feesTotal)
  const grandTotal = round2(netSubtotal + totalCharges)

  return {
    items: pricedItems,
    itemMap,
    grossSubtotal,
    discountTotal,
    netSubtotal,
    feeBreakdowns,
    taxTotal,
    feesTotal,
    totalCharges,
    grandTotal,
  }
}

/**
 * Safely parses `invoice.appliedFees` across all formats:
 * - Structured object: { fees: AppliedFeeBreakdown[], itemDiscounts?: Record<string, ItemDiscountMeta> }
 * - Array of AppliedFeeBreakdown objects
 * - Legacy string[] of fee IDs
 */
export function parseInvoiceMeta(raw: any): ParsedInvoiceMeta {
  const empty: ParsedInvoiceMeta = { fees: [], itemDiscounts: {} }
  if (!raw) return empty

  let parsed: any = raw
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw)
    } catch {
      return empty
    }
  }

  if (Array.isArray(parsed)) {
    const fees = parsed.filter(
      (entry): entry is AppliedFeeBreakdown =>
        entry && typeof entry === 'object' && typeof entry.name === 'string' && typeof entry.amount === 'number'
    )
    return { fees, itemDiscounts: {} }
  }

  if (parsed && typeof parsed === 'object') {
    const fees = Array.isArray(parsed.fees)
      ? parsed.fees.filter(
          (entry: any): entry is AppliedFeeBreakdown =>
            entry && typeof entry === 'object' && typeof entry.name === 'string' && typeof entry.amount === 'number'
        )
      : []
    const itemDiscounts =
      parsed.itemDiscounts && typeof parsed.itemDiscounts === 'object'
        ? (parsed.itemDiscounts as Record<string, ItemDiscountMeta>)
        : {}
    return { fees, itemDiscounts }
  }

  return empty
}
