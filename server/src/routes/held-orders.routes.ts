import { Router, Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { authenticate, AuthRequest } from '../middleware/auth.middleware.js'

const router = Router()

function isDbOfflineError(err: any): boolean {
  const code = String(err?.code || '')
  const msg = String(err?.message || '').toLowerCase()
  return (
    code === 'P1001' ||
    code === 'P1002' ||
    code === 'P1008' ||
    code === 'P1017' ||
    msg.includes("can't reach database server") ||
    msg.includes('connection timed out') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('etimedout')
  )
}

function formatHeldOrder(row: any) {
  let items: any[] = []
  try {
    items = row.itemsJson ? JSON.parse(row.itemsJson) : []
  } catch {
    items = []
  }
  return {
    id: row.id,
    merchantId: row.merchantId,
    branchId: row.branchId,
    label: row.label,
    cashierName: row.cashierName || 'Cashier',
    discountPercent: row.discountPercent ?? 0,
    total: row.total ?? 0,
    items,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
  }
}

// GET /api/held-orders
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const requestedMerchantId = req.query.merchantId ? String(req.query.merchantId) : undefined
    const merchantId =
      req.user?.role === 'SUPER_ADMIN'
        ? requestedMerchantId || req.user?.merchantId || undefined
        : req.user?.merchantId || requestedMerchantId

    const where: any = {}
    if (merchantId && merchantId !== 'all') {
      where.merchantId = merchantId
    }

    const rows = await prisma.heldOrder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })

    res.json(rows.map(formatHeldOrder))
  } catch (error: any) {
    if (isDbOfflineError(error)) {
      return res.status(503).json({ offline: true, error: 'Database unreachable' })
    }
    res.status(500).json({ error: error.message || 'Failed to load held orders' })
  }
})

// POST /api/held-orders
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { merchantId: reqMerchantId, branchId, label, cashierName, items, discountPercent, total } =
      req.body || {}

    const merchantId =
      req.user?.role === 'SUPER_ADMIN'
        ? reqMerchantId || req.user?.merchantId
        : req.user?.merchantId || reqMerchantId

    if (!merchantId) {
      return res.status(400).json({ error: 'merchantId is required' })
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Held order must contain at least one item' })
    }

    const created = await prisma.heldOrder.create({
      data: {
        merchantId,
        branchId: branchId || null,
        label: String(label || 'Held Order').trim(),
        cashierName: cashierName ? String(cashierName).trim() : null,
        discountPercent: Number(discountPercent) || 0,
        total: Number(total) || 0,
        itemsJson: JSON.stringify(items),
      },
    })

    res.status(201).json(formatHeldOrder(created))
  } catch (error: any) {
    if (isDbOfflineError(error)) {
      return res.status(503).json({ offline: true, error: 'Database unreachable' })
    }
    res.status(400).json({ error: error.message || 'Failed to save held order' })
  }
})

// DELETE /api/held-orders/:id
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id)
    const existing = await prisma.heldOrder.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: 'Held order not found' })
    }
    if (
      req.user?.role !== 'SUPER_ADMIN' &&
      req.user?.merchantId &&
      existing.merchantId !== req.user.merchantId
    ) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    await prisma.heldOrder.delete({ where: { id } })
    res.json({ success: true, id })
  } catch (error: any) {
    if (isDbOfflineError(error)) {
      return res.status(503).json({ offline: true, error: 'Database unreachable' })
    }
    res.status(400).json({ error: error.message || 'Failed to delete held order' })
  }
})

export default router
