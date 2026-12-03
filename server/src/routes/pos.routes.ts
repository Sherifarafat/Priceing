import { Router, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma.js'

const router = Router()
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-saas-jwt-key-2026-secure-random'

function isDbOffline(err: any): boolean {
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

// GET /api/pos/bootstrap/:merchantId
// Standalone merchant-isolated bootstrap for POS Terminal (works on phones without Portal login)
router.get('/bootstrap/:merchantId', async (req: Request, res: Response) => {
  try {
    const merchantId = String(req.params.merchantId || '').trim()
    if (!merchantId) {
      return res.status(400).json({ error: 'merchantId is required' })
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
    })

    if (!merchant) {
      return res.status(404).json({ error: 'Merchant not found' })
    }

    const [
      branches,
      categories,
      products,
      users,
      fees,
      offers,
      invoiceTemplate,
      clients,
      heldOrders,
      serviceCategories,
      serviceItems,
      subServices,
    ] = await Promise.all([
      prisma.branch.findMany({
        where: { merchantId },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.category.findMany({
        where: { merchantId },
        orderBy: { name: 'asc' },
      }),
      prisma.product.findMany({
        where: { merchantId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.findMany({
        where: {
          merchantId,
          status: { not: 'Inactive' },
          role: { in: ['CASHIER', 'MERCHANT_STAFF', 'MERCHANT_MANAGER'] },
        },
        select: {
          id: true,
          email: true,
          username: true,
          name: true,
          role: true,
          merchantId: true,
          branchId: true,
          pin: true,
          status: true,
          permissions: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.fee.findMany({
        where: { OR: [{ merchantId }, { merchantId: null }] },
      }),
      prisma.offer.findMany({
        where: { merchantId, isActive: true },
      }),
      prisma.invoiceTemplate.findUnique({
        where: { merchantId },
      }),
      prisma.client.findMany({
        where: { merchantId },
        orderBy: { updatedAt: 'desc' },
        take: 500,
      }),
      prisma.heldOrder.findMany({
        where: { merchantId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.serviceCategory.findMany({
        where: { status: { not: 'Inactive' } },
      }),
      prisma.serviceItem.findMany({
        where: { status: { not: 'Inactive' } },
      }),
      prisma.subService.findMany({
        where: { status: { not: 'Inactive' } },
      }),
    ])

    const branchIds = new Set(branches.map((b) => b.id))
    const scopedServiceCategories = serviceCategories.filter(
      (sc) => !sc.branchId || branchIds.has(sc.branchId)
    )
    const scopedServiceCatIds = new Set(scopedServiceCategories.map((c) => c.id))
    const scopedServiceItems = serviceItems.filter((si) => scopedServiceCatIds.has(si.categoryId))
    const scopedServiceItemIds = new Set(scopedServiceItems.map((si) => si.id))
    const scopedSubServices = subServices.filter((sub) => scopedServiceItemIds.has(sub.serviceId))

    let parsedFeatures: any = undefined
    if (merchant.features) {
      try {
        parsedFeatures = JSON.parse(merchant.features)
      } catch {}
    }

    const formattedUsers = users.map((u) => {
      let parsedPerms = {}
      if (u.permissions) {
        try {
          parsedPerms = JSON.parse(u.permissions)
        } catch {}
      }
      return {
        ...u,
        pin: u.pin || '1234',
        permissions: parsedPerms,
      }
    })

    const formattedOffers = offers.map((o) => {
      let productIds: string[] = []
      if (o.productIds) {
        try {
          productIds = JSON.parse(o.productIds)
        } catch {}
      }
      return { ...o, productIds }
    })

    const formattedProducts = products.map((p) => {
      let feeIds: string[] = []
      if (p.feeIds) {
        try {
          feeIds = JSON.parse(p.feeIds)
        } catch {}
      }

      // Resolve best active Dashboard offer for this product (lowest discounted price wins)
      let activeOffer: any = null
      const basePrice = Number(p.price) || 0
      if (basePrice > 0) {
        for (const o of formattedOffers) {
          if (!o.isActive || !o.productIds.includes(p.id)) continue
          const val = Number(o.discountValue) || 0
          if (val <= 0) continue
          const rawDiscounted =
            o.discountType === 'PERCENTAGE' ? basePrice * (1 - val / 100) : basePrice - val
          const discountedPrice = Math.max(0, Math.round((rawDiscounted + Number.EPSILON) * 100) / 100)
          const discountPercent = Math.min(
            100,
            Math.round(((basePrice - discountedPrice) / basePrice) * 100)
          )
          if (!activeOffer || discountedPrice < activeOffer.discountedPrice) {
            activeOffer = {
              id: o.id,
              title: o.title,
              description: o.description,
              discountType: o.discountType,
              discountValue: val,
              originalPrice: basePrice,
              discountedPrice,
              discountPercent,
            }
          }
        }
      }

      return { ...p, feeIds, activeOffer }
    })

    const formattedHeldOrders = heldOrders.map((row) => {
      let items: any[] = []
      try {
        items = row.itemsJson ? JSON.parse(row.itemsJson) : []
      } catch {}
      return {
        id: row.id,
        merchantId: row.merchantId,
        branchId: row.branchId,
        label: row.label,
        cashierName: row.cashierName || 'Cashier',
        discountPercent: row.discountPercent ?? 0,
        total: row.total ?? 0,
        items,
        createdAt: row.createdAt.toISOString(),
      }
    })

    res.json({
      merchant: { ...merchant, features: parsedFeatures },
      branches,
      categories,
      products: formattedProducts,
      users: formattedUsers,
      fees,
      offers: formattedOffers,
      invoiceTemplate,
      clients,
      heldOrders: formattedHeldOrders,
      serviceCategories: scopedServiceCategories,
      serviceItems: scopedServiceItems,
      subServices: scopedSubServices,
    })
  } catch (error: any) {
    if (isDbOffline(error)) {
      return res.status(503).json({ offline: true, error: 'Database unreachable' })
    }
    res.status(500).json({ error: error.message || 'Failed to load POS store data' })
  }
})

// POST /api/pos/pin-login
// Verifies cashier PIN strictly within the target merchant and returns a POS-only JWT
router.post('/pin-login', async (req: Request, res: Response) => {
  try {
    const { merchantId, userId, pin } = req.body || {}
    if (!merchantId || !userId || !pin) {
      return res.status(400).json({ error: 'merchantId, userId and pin are required' })
    }

    const user = await prisma.user.findFirst({
      where: {
        id: String(userId),
        merchantId: String(merchantId),
        status: 'Active',
      },
    })

    if (!user) {
      return res.status(404).json({ error: 'Cashier account not found for this merchant' })
    }

    const expectedPin = (user.pin || '1234').trim()
    if (String(pin).trim() !== expectedPin) {
      return res.status(401).json({ error: 'Incorrect PIN' })
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, merchantId: user.merchantId, posOnly: true },
      JWT_SECRET,
      { expiresIn: '7d' }
    )

    let parsedPerms = {}
    if (user.permissions) {
      try {
        parsedPerms = JSON.parse(user.permissions)
      } catch {}
    }

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        role: user.role,
        merchantId: user.merchantId,
        branchId: user.branchId,
        pin: expectedPin,
        status: user.status,
        permissions: parsedPerms,
      },
    })
  } catch (error: any) {
    if (isDbOffline(error)) {
      return res.status(503).json({ offline: true, error: 'Database unreachable' })
    }
    res.status(500).json({ error: error.message || 'PIN verification failed' })
  }
})

export default router
