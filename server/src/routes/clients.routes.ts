import { Router, Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { authenticate, AuthRequest } from '../middleware/auth.middleware.js'
import {
  formatWhatsAppNumber,
  lookupWhatsAppProfileName,
  sendBulkWhatsAppMessages,
} from '../services/whatsapp.service.js'

const router = Router()

const GENERIC_NAMES = new Set([
  '',
  'عميل نقدي',
  'عميل نقدي (walk-in)',
  'walk-in',
  'walk-in customer',
  'guest',
  'عميل',
])

function isMeaningfulName(name?: string | null): boolean {
  if (!name) return false
  const clean = name.trim()
  if (!clean) return false
  return !GENERIC_NAMES.has(clean.toLowerCase())
}

async function resolveMerchantId(req: AuthRequest, requested?: string): Promise<string> {
  if (req.user?.role !== 'SUPER_ADMIN' && req.user?.merchantId) {
    return req.user.merchantId
  }
  if (requested && requested !== 'all') {
    return requested
  }
  if (req.user?.merchantId) {
    return req.user.merchantId
  }
  const first = await prisma.merchant.findFirst({
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  })
  return first?.id || ''
}

export async function upsertClientFromPhone(params: {
  merchantId: string
  phone?: string | null
  name?: string | null
  orderTotal?: number
  incrementOrder?: boolean
  orderDate?: Date
}) {
  const { merchantId, phone, name, orderTotal = 0, incrementOrder = true, orderDate } = params
  if (!merchantId || !phone) return null

  const normalizedPhone = formatWhatsAppNumber(phone)
  if (!normalizedPhone || normalizedPhone.length < 8) return null

  const existing = await prisma.client.findUnique({
    where: {
      merchantId_phone: {
        merchantId,
        phone: normalizedPhone,
      },
    },
  })

  const providedMeaningful = isMeaningfulName(name) ? name!.trim() : null

  let lookedUpName: string | null = null
  if (!providedMeaningful && !existing?.name) {
    try {
      const res = await lookupWhatsAppProfileName(merchantId, normalizedPhone)
      if (res.name && isMeaningfulName(res.name)) {
        lookedUpName = res.name.trim()
      }
    } catch {}
  }

  const now = orderDate || new Date()

  if (existing) {
    const nextName = providedMeaningful || existing.name || lookedUpName || null
    const nextWhatsappName = lookedUpName || existing.whatsappName || null

    return prisma.client.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        whatsappName: nextWhatsappName,
        totalOrders: incrementOrder ? { increment: 1 } : existing.totalOrders,
        totalSpent: incrementOrder
          ? { increment: Math.max(0, Number(orderTotal) || 0) }
          : existing.totalSpent,
        lastOrderAt: incrementOrder ? now : existing.lastOrderAt || now,
      },
    })
  }

  return prisma.client.create({
    data: {
      merchantId,
      phone: normalizedPhone,
      name: providedMeaningful || lookedUpName || null,
      whatsappName: lookedUpName || null,
      totalOrders: incrementOrder ? 1 : 0,
      totalSpent: incrementOrder ? Math.max(0, Number(orderTotal) || 0) : 0,
      lastOrderAt: incrementOrder ? now : null,
    },
  })
}

async function syncHistoricalInvoicesToClients(merchantId?: string) {
  try {
    const where: any = {
      customerPhone: { not: null },
    }
    if (merchantId) where.merchantId = merchantId

    const invoices = await prisma.invoice.findMany({
      where,
      select: {
        merchantId: true,
        customerPhone: true,
        customerName: true,
        grandTotal: true,
        issuedAt: true,
      },
      orderBy: { issuedAt: 'asc' },
    })

    if (invoices.length === 0) return

    const grouped = new Map<
      string,
      {
        merchantId: string
        phone: string
        name: string | null
        totalOrders: number
        totalSpent: number
        lastOrderAt: Date
      }
    >()

    for (const inv of invoices) {
      const normalized = formatWhatsAppNumber(inv.customerPhone || '')
      if (!normalized || normalized.length < 8) continue
      const key = `${inv.merchantId}__${normalized}`
      const cur = grouped.get(key)
      const realName = isMeaningfulName(inv.customerName) ? inv.customerName!.trim() : null
      if (!cur) {
        grouped.set(key, {
          merchantId: inv.merchantId,
          phone: normalized,
          name: realName,
          totalOrders: 1,
          totalSpent: Number(inv.grandTotal) || 0,
          lastOrderAt: inv.issuedAt,
        })
      } else {
        cur.totalOrders += 1
        cur.totalSpent += Number(inv.grandTotal) || 0
        if (realName) cur.name = realName
        if (inv.issuedAt > cur.lastOrderAt) cur.lastOrderAt = inv.issuedAt
      }
    }

    for (const g of grouped.values()) {
      const exists = await prisma.client.findUnique({
        where: { merchantId_phone: { merchantId: g.merchantId, phone: g.phone } },
        select: { id: true },
      })
      if (!exists) {
        await prisma.client
          .create({
            data: {
              merchantId: g.merchantId,
              phone: g.phone,
              name: g.name,
              totalOrders: g.totalOrders,
              totalSpent: Math.round(g.totalSpent * 100) / 100,
              lastOrderAt: g.lastOrderAt,
            },
          })
          .catch(() => {})
      }
    }
  } catch {}
}

// GET /api/clients/lookup?phone=...&merchantId=...
router.get('/lookup', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const rawPhone = String(req.query.phone || '').trim()
    const normalized = formatWhatsAppNumber(rawPhone)
    if (!normalized || normalized.length < 8) {
      return res.json({
        phone: normalized,
        name: null,
        existingClient: null,
        onWhatsApp: false,
        source: null,
      })
    }

    const merchantId = await resolveMerchantId(req, req.query.merchantId as string | undefined)

    if (merchantId) {
      const existing = await prisma.client.findUnique({
        where: {
          merchantId_phone: {
            merchantId,
            phone: normalized,
          },
        },
      })
      if (existing && (existing.name || existing.whatsappName)) {
        return res.json({
          phone: normalized,
          name: existing.name || existing.whatsappName,
          existingClient: existing,
          onWhatsApp: true,
          source: 'db',
        })
      }
    }

    const lookup = await lookupWhatsAppProfileName(merchantId, normalized)
    return res.json({
      phone: normalized,
      name: lookup.name,
      existingClient: null,
      onWhatsApp: lookup.onWhatsApp,
      source: lookup.source,
    })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// GET /api/clients
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { search, merchantId: queryMerchantId } = req.query
    const where: any = {}

    let scopedMerchantId: string | undefined
    if (req.user?.role !== 'SUPER_ADMIN') {
      scopedMerchantId = req.user?.merchantId || undefined
      if (scopedMerchantId) where.merchantId = scopedMerchantId
    } else if (queryMerchantId && queryMerchantId !== 'all') {
      scopedMerchantId = String(queryMerchantId)
      where.merchantId = scopedMerchantId
    }

    await syncHistoricalInvoicesToClients(scopedMerchantId)

    if (search && String(search).trim()) {
      const q = String(search).trim()
      const normalizedDigits = formatWhatsAppNumber(q)
      where.OR = [
        { name: { contains: q } },
        { whatsappName: { contains: q } },
        { phone: { contains: q } },
        ...(normalizedDigits ? [{ phone: { contains: normalizedDigits } }] : []),
        { notes: { contains: q } },
      ]
    }

    const clients = await prisma.client.findMany({
      where,
      include: {
        merchant: { select: { id: true, name: true } },
      },
      orderBy: [{ lastOrderAt: 'desc' }, { createdAt: 'desc' }],
    })

    res.json(clients)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// POST /api/clients
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { name, phone, notes, merchantId: reqMerchantId } = req.body || {}
    const normalized = formatWhatsAppNumber(phone || '')
    if (!normalized || normalized.length < 8) {
      return res.status(400).json({ error: 'من فضلك أدخل رقم هاتف صحيح (مثال: 010XXXXXXXX).' })
    }

    const merchantId = await resolveMerchantId(req, reqMerchantId)
    if (!merchantId) {
      return res.status(400).json({ error: 'Merchant is required' })
    }

    const existing = await prisma.client.findUnique({
      where: { merchantId_phone: { merchantId, phone: normalized } },
    })

    if (existing) {
      return res.status(409).json({
        error: `العميل برقم +${normalized} مسجل بالفعل${existing.name ? ` باسم "${existing.name}"` : ''}.`,
      })
    }

    let resolvedName = isMeaningfulName(name) ? String(name).trim() : null
    let whatsappName: string | null = null

    if (!resolvedName) {
      const lookup = await lookupWhatsAppProfileName(merchantId, normalized).catch(() => null)
      if (lookup?.name && isMeaningfulName(lookup.name)) {
        resolvedName = lookup.name.trim()
        whatsappName = lookup.name.trim()
      }
    }

    const created = await prisma.client.create({
      data: {
        merchantId,
        phone: normalized,
        name: resolvedName,
        whatsappName,
        notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      },
      include: {
        merchant: { select: { id: true, name: true } },
      },
    })

    res.status(201).json(created)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// PUT /api/clients/:id
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const existing = await prisma.client.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ error: 'Client not found' })

    if (req.user?.role !== 'SUPER_ADMIN' && existing.merchantId !== req.user?.merchantId) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    const { name, phone, notes } = req.body || {}
    let nextPhone = existing.phone

    if (phone !== undefined) {
      const normalized = formatWhatsAppNumber(phone)
      if (!normalized || normalized.length < 8) {
        return res.status(400).json({ error: 'رقم الهاتف غير صالح.' })
      }
      if (normalized !== existing.phone) {
        const duplicate = await prisma.client.findUnique({
          where: { merchantId_phone: { merchantId: existing.merchantId, phone: normalized } },
        })
        if (duplicate) {
          return res.status(409).json({ error: `الرقم +${normalized} مسجل لعميل آخر بالفعل.` })
        }
        nextPhone = normalized
      }
    }

    const updated = await prisma.client.update({
      where: { id },
      data: {
        name: name !== undefined ? (String(name).trim() || null) : existing.name,
        phone: nextPhone,
        notes: notes !== undefined ? (String(notes).trim() || null) : existing.notes,
      },
      include: {
        merchant: { select: { id: true, name: true } },
      },
    })

    res.json(updated)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// POST /api/clients/:id/lookup-name
router.post('/:id/lookup-name', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const existing = await prisma.client.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ error: 'Client not found' })

    if (req.user?.role !== 'SUPER_ADMIN' && existing.merchantId !== req.user?.merchantId) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    const lookup = await lookupWhatsAppProfileName(existing.merchantId, existing.phone)
    if (lookup.name && isMeaningfulName(lookup.name)) {
      const updated = await prisma.client.update({
        where: { id },
        data: {
          name: existing.name || lookup.name.trim(),
          whatsappName: lookup.name.trim(),
        },
        include: {
          merchant: { select: { id: true, name: true } },
        },
      })
      return res.json({ found: true, name: lookup.name.trim(), source: lookup.source, client: updated })
    }

    res.json({ found: false, name: null, onWhatsApp: lookup.onWhatsApp, client: existing })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// DELETE /api/clients/:id
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const existing = await prisma.client.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ error: 'Client not found' })

    if (req.user?.role !== 'SUPER_ADMIN' && existing.merchantId !== req.user?.merchantId) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    await prisma.client.delete({ where: { id } })
    res.json({ success: true })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// POST /api/clients/bulk-whatsapp
router.post('/bulk-whatsapp', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const {
      merchantId: reqMerchantId,
      clientIds,
      sendToAll = false,
      message,
    } = req.body || {}

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'نص الرسالة مطلوب.' })
    }

    const merchantId = await resolveMerchantId(req, reqMerchantId)
    if (!merchantId) {
      return res.status(400).json({ error: 'Merchant is required' })
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { name: true },
    })

    const where: any = { merchantId }
    if (!sendToAll) {
      if (!Array.isArray(clientIds) || clientIds.length === 0) {
        return res.status(400).json({ error: 'اختر عميلاً واحداً على الأقل أو اختر الإرسال لكل العملاء.' })
      }
      where.id = { in: clientIds.map(String) }
    }

    const targets = await prisma.client.findMany({
      where,
      select: { id: true, name: true, whatsappName: true, phone: true },
      orderBy: { createdAt: 'desc' },
    })

    if (targets.length === 0) {
      return res.status(400).json({ error: 'لا يوجد عملاء مسجلين للإرسال إليهم.' })
    }

    const report = await sendBulkWhatsAppMessages(
      merchantId,
      targets.map((c) => ({
        id: c.id,
        name: c.name || c.whatsappName,
        phone: c.phone,
      })),
      String(message).trim(),
      merchant?.name || undefined
    )

    res.json(report)
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'فشل إرسال الرسائل الجماعية عبر واتساب' })
  }
})

export default router

