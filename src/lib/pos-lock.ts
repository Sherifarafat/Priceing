const POS_LOCK_KEY = 'pos_standalone_lock_merchant_id'

export function getLockedPosMerchantId(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(POS_LOCK_KEY) || null
  } catch {
    return null
  }
}

export function lockStandalonePosTab(merchantId: string): void {
  if (typeof window === 'undefined' || !merchantId) return
  try {
    window.sessionStorage.setItem(POS_LOCK_KEY, merchantId)
  } catch {}
}

export function getMerchantPosUrl(merchantId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/pos?merchantId=${encodeURIComponent(merchantId)}`
}
