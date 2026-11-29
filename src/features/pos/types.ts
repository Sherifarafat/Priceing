import type { Product, User, Branch, Merchant } from '@/types/saas'

export interface POSCartItem {
  product: Product
  quantity: number
  unitPrice: number
  total: number
  note?: string
}

export type SinglePaymentMethod = 'CASH' | 'CARD' | 'QR' | 'INSTAPAY'
export type PaymentMethod = SinglePaymentMethod | 'SPLIT'

export interface SplitPaymentEntry {
  id: string
  method: SinglePaymentMethod
  amount: string
  referenceNumber?: string
}

export interface HeldOrder {
  id: string
  label: string
  createdAt: string
  cashierName: string
  items: POSCartItem[]
  discountPercent: number
  total: number
}

export interface POSSession {
  merchant: Merchant
  branch: Branch | null
  cashier: User
}
