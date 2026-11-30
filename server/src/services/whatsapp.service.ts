import makeWASocket, {
  Browsers,
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  proto,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataTypeMap,
  type WASocket,
} from '@whiskeysockets/baileys'
import QRCode from 'qrcode'
import pino from 'pino'
import { prisma } from '../lib/prisma.js'

export type WhatsAppStatus = 'disconnected' | 'connecting' | 'qr' | 'connected'

export interface WhatsAppSessionSnapshot {
  status: WhatsAppStatus
  qrDataUrl: string | null
  phoneNumber: string | null
  name: string | null
  lastError: string | null
}

interface MerchantSession {
  merchantId: string
  socket: WASocket | null
  status: WhatsAppStatus
  qrDataUrl: string | null
  phoneNumber: string | null
  name: string | null
  lastError: string | null
  reconnectTimer: ReturnType<typeof setTimeout> | null
  manuallyDisconnected: boolean
  contactNames: Map<string, string>
}

const sessions = new Map<string, MerchantSession>()
const silentLogger = pino({ level: 'silent' })

function sanitizeId(merchantId: string): string {
  return merchantId.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default'
}

async function clearSupabaseAuthState(merchantId: string): Promise<void> {
  const safeId = sanitizeId(merchantId)
  await prisma.whatsAppAuthState.deleteMany({ where: { merchantId: safeId } })
}

async function useSupabaseAuthState(
  merchantId: string
): Promise<{ state: AuthenticationState; saveCreds: () => Promise<void> }> {
  const safeId = sanitizeId(merchantId)

  const writeData = async (keyId: string, data: any) => {
    const serialized = JSON.stringify(data, BufferJSON.replacer)
    await prisma.whatsAppAuthState.upsert({
      where: { merchantId_keyId: { merchantId: safeId, keyId } },
      create: { merchantId: safeId, keyId, data: serialized },
      update: { data: serialized },
    })
  }

  const readData = async (keyId: string) => {
    const row = await prisma.whatsAppAuthState.findUnique({
      where: { merchantId_keyId: { merchantId: safeId, keyId } },
    })
    if (!row) return null
    try {
      return JSON.parse(row.data, BufferJSON.reviver)
    } catch {
      return null
    }
  }

  const creds: AuthenticationCreds = (await readData('creds')) || initAuthCreds()

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
          const result: { [id: string]: SignalDataTypeMap[T] } = {}
          if (!ids.length) return result
          const keyIds = ids.map((id) => `${type}-${id}`)
          const rows = await prisma.whatsAppAuthState.findMany({
            where: { merchantId: safeId, keyId: { in: keyIds } },
          })
          const rowMap = new Map(rows.map((r) => [r.keyId, r.data]))
          for (const id of ids) {
            const raw = rowMap.get(`${type}-${id}`)
            if (!raw) continue
            try {
              let value = JSON.parse(raw, BufferJSON.reviver)
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value)
              }
              result[id] = value
            } catch {
              // ignore corrupt key
            }
          }
          return result
        },
        set: async (data) => {
          const ops: Promise<any>[] = []
          for (const category in data) {
            const entries = data[category as keyof SignalDataTypeMap]
            if (!entries) continue
            for (const id in entries) {
              const value = entries[id]
              const keyId = `${category}-${id}`
              if (value) {
                ops.push(writeData(keyId, value))
              } else {
                ops.push(
                  prisma.whatsAppAuthState
                    .deleteMany({ where: { merchantId: safeId, keyId } })
                    .catch(() => {})
                )
              }
            }
          }
          await Promise.all(ops)
        },
      },
    },
    saveCreds: async () => {
      await writeData('creds', creds)
    },
  }
}

function ensureSessionEntry(merchantId: string): MerchantSession {
  let entry = sessions.get(merchantId)
  if (!entry) {
    entry = {
      merchantId,
      socket: null,
      status: 'disconnected',
      qrDataUrl: null,
      phoneNumber: null,
      name: null,
      lastError: null,
      reconnectTimer: null,
      manuallyDisconnected: false,
      contactNames: new Map<string, string>(),
    }
    sessions.set(merchantId, entry)
  }
  return entry
}

function cacheContactName(entry: MerchantSession, rawJidOrPhone?: string | null, rawName?: string | null) {
  if (!rawJidOrPhone || !rawName) return
  const cleanName = String(rawName).trim()
  if (!cleanName || /^\+?\d[\d\s-]{6,}$/.test(cleanName)) return
  const digits = formatWhatsAppNumber(rawJidOrPhone.split('@')[0].split(':')[0])
  if (digits && digits.length >= 10) {
    entry.contactNames.set(digits, cleanName)
  }
}

export function getWhatsAppStatus(merchantId: string): WhatsAppSessionSnapshot {
  const entry = sessions.get(merchantId)
  if (!entry) {
    return {
      status: 'disconnected',
      qrDataUrl: null,
      phoneNumber: null,
      name: null,
      lastError: null,
    }
  }
  return {
    status: entry.status,
    qrDataUrl: entry.qrDataUrl,
    phoneNumber: entry.phoneNumber,
    name: entry.name,
    lastError: entry.lastError,
  }
}

export function formatWhatsAppNumber(raw: string): string {
  const ascii = String(raw || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  let digits = ascii.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) digits = digits.slice(2)
  // Auto-prefix Egypt (+20) for 01X... or 1X... mobile numbers
  if (digits.length === 11 && digits.startsWith('01')) {
    digits = `2${digits}`
  } else if (digits.length === 10 && digits.startsWith('1')) {
    digits = `20${digits}`
  }
  return digits
}

export async function connectWhatsApp(merchantId: string): Promise<WhatsAppSessionSnapshot> {
  const entry = ensureSessionEntry(merchantId)

  if (entry.status === 'connected' && entry.socket) {
    return getWhatsAppStatus(merchantId)
  }

  // Clear any pending reconnect timer and close stale socket cleanly
  if (entry.reconnectTimer) {
    clearTimeout(entry.reconnectTimer)
    entry.reconnectTimer = null
  }
  if (entry.socket) {
    try {
      entry.socket.end(undefined)
    } catch {}
    entry.socket = null
  }

  entry.manuallyDisconnected = false
  entry.status = 'connecting'
  entry.qrDataUrl = null
  entry.lastError = null

  try {
    const { state, saveCreds } = await useSupabaseAuthState(merchantId)
    let version: [number, number, number] | undefined
    try {
      const latest = await fetchLatestBaileysVersion()
      version = latest.version
    } catch {
      // Fall back to Baileys bundled version if version check fails
    }

    const sock = makeWASocket({
      auth: state,
      version,
      logger: silentLogger,
      browser: Browsers.ubuntu('Green Scan POS'),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    })

    entry.socket = sock

    sock.ev.on('creds.update', saveCreds)

    // Automatically harvest real WhatsApp contact names & pushNames for phone lookup
    sock.ev.on('contacts.upsert', (contacts) => {
      for (const c of contacts || []) {
        cacheContactName(entry, c.id, c.name || c.notify || c.verifiedName)
      }
    })
    sock.ev.on('contacts.update', (updates) => {
      for (const c of updates || []) {
        cacheContactName(entry, c.id, c.name || c.notify || c.verifiedName)
      }
    })
    sock.ev.on('messaging-history.set', (data) => {
      for (const c of data?.contacts || []) {
        cacheContactName(entry, c.id, c.name || c.notify || c.verifiedName)
      }
    })
    sock.ev.on('messages.upsert', (ev) => {
      for (const msg of ev?.messages || []) {
        if (!msg.key?.fromMe && msg.pushName) {
          cacheContactName(entry, msg.key?.remoteJid, msg.pushName)
        }
      }
    })

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update

      if (qr) {
        try {
          entry.qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 })
          entry.status = 'qr'
          entry.lastError = null
        } catch (err: any) {
          entry.lastError = err?.message || 'Failed to render QR code'
        }
      }

      if (connection === 'open') {
        entry.status = 'connected'
        entry.qrDataUrl = null
        entry.lastError = null
        const rawJid = sock.user?.id || ''
        entry.phoneNumber = rawJid.split(':')[0]?.split('@')[0] || null
        entry.name = sock.user?.name || null
        console.log(`✅ WhatsApp connected for merchant ${merchantId} (+${entry.phoneNumber})`)
      }

      if (connection === 'close') {
        const statusCode = (lastDisconnect?.error as any)?.output?.statusCode
        const isLoggedOut = statusCode === DisconnectReason.loggedOut

        entry.socket = null
        entry.qrDataUrl = null

        if (entry.manuallyDisconnected || isLoggedOut) {
          entry.status = 'disconnected'
          entry.phoneNumber = null
          entry.name = null
          if (isLoggedOut) {
            try {
              await clearSupabaseAuthState(merchantId)
            } catch {}
            entry.lastError = 'تم تسجيل الخروج من واتساب. أعد مسح كود الـ QR للربط مجدداً.'
          }
          return
        }

        // Auto-reconnect (especially required on statusCode 515 right after QR scan)
        entry.status = 'connecting'
        const delayMs = statusCode === DisconnectReason.restartRequired ? 400 : 2500
        entry.reconnectTimer = setTimeout(() => {
          connectWhatsApp(merchantId).catch(() => {})
        }, delayMs)
      }
    })
  } catch (err: any) {
    entry.status = 'disconnected'
    entry.lastError = err?.message || 'تعذر الاتصال بسيرفر واتساب'
  }

  return getWhatsAppStatus(merchantId)
}

export async function disconnectWhatsApp(merchantId: string): Promise<void> {
  const entry = sessions.get(merchantId)

  if (entry) {
    entry.manuallyDisconnected = true
    if (entry.reconnectTimer) {
      clearTimeout(entry.reconnectTimer)
      entry.reconnectTimer = null
    }
    if (entry.socket) {
      try {
        await entry.socket.logout()
      } catch {
        try {
          entry.socket.end(undefined)
        } catch {}
      }
      entry.socket = null
    }
    entry.status = 'disconnected'
    entry.qrDataUrl = null
    entry.phoneNumber = null
    entry.name = null
    entry.lastError = null
  }

  try {
    await clearSupabaseAuthState(merchantId)
  } catch {}
}

async function resolveRecipientJid(
  entry: MerchantSession,
  phone: string
): Promise<{ targetJid: string; formatted: string }> {
  if (!entry || entry.status !== 'connected' || !entry.socket) {
    throw new Error('واتساب المتجر غير متصل حالياً. اربطه أولاً عبر مسح الـ QR.')
  }

  const formatted = formatWhatsAppNumber(phone)
  if (!formatted || formatted.length < 10) {
    throw new Error('رقم الهاتف غير صحيح. أدخل رقم واتساب صحيح (مثال: 010XXXXXXXX).')
  }

  let targetJid = `${formatted}@s.whatsapp.net`
  try {
    const check = await entry.socket.onWhatsApp(formatted)
    if (Array.isArray(check) && check.length > 0) {
      if (!check[0].exists) {
        throw new Error(`الرقم +${formatted} غير مسجل على واتساب.`)
      }
      if (check[0].jid) {
        targetJid = check[0].jid
      }
    }
  } catch (err: any) {
    if (err?.message?.includes('غير مسجل')) throw err
    // Ignore transient lookup errors and try sending directly
  }

  return { targetJid, formatted }
}

export async function sendWhatsAppMessage(
  merchantId: string,
  phone: string,
  message: string
): Promise<{ success: boolean; messageId?: string; to: string }> {
  const entry = sessions.get(merchantId)
  if (!entry || entry.status !== 'connected' || !entry.socket) {
    throw new Error('واتساب المتجر غير متصل حالياً. اربطه أولاً عبر مسح الـ QR.')
  }

  const { targetJid, formatted } = await resolveRecipientJid(entry, phone)
  const sent = await entry.socket.sendMessage(targetJid, { text: message })
  return {
    success: true,
    messageId: sent?.key?.id || undefined,
    to: formatted,
  }
}

export async function sendWhatsAppDocument(
  merchantId: string,
  phone: string,
  pdfBuffer: Buffer,
  fileName: string,
  caption?: string
): Promise<{ success: boolean; messageId?: string; to: string }> {
  const entry = sessions.get(merchantId)
  if (!entry || entry.status !== 'connected' || !entry.socket) {
    throw new Error('واتساب المتجر غير متصل حالياً. اربطه أولاً من الداشبورد ← الفواتير ← ربط واتساب.')
  }

  const { targetJid, formatted } = await resolveRecipientJid(entry, phone)
  const safeFileName = (fileName || 'invoice.pdf').endsWith('.pdf')
    ? fileName || 'invoice.pdf'
    : `${fileName}.pdf`

  const sent = await entry.socket.sendMessage(targetJid, {
    document: pdfBuffer,
    mimetype: 'application/pdf',
    fileName: safeFileName,
    caption: caption || undefined,
  })

  return {
    success: true,
    messageId: sent?.key?.id || undefined,
    to: formatted,
  }
}

export async function lookupWhatsAppProfileName(
  merchantId: string,
  phone: string
): Promise<{
  phone: string
  name: string | null
  onWhatsApp: boolean
  source: string | null
}> {
  const formatted = formatWhatsAppNumber(phone)
  if (!formatted || formatted.length < 10) {
    return { phone: formatted, name: null, onWhatsApp: false, source: null }
  }

  const entry = sessions.get(merchantId)
  let onWhatsApp = false
  let targetJid = `${formatted}@s.whatsapp.net`

  // 1. Check live Baileys harvested contact/pushName cache
  const cached = entry?.contactNames.get(formatted)
  if (cached) {
    return { phone: formatted, name: cached, onWhatsApp: true, source: 'whatsapp_contacts' }
  }

  // 2. Check live connected Baileys socket (onWhatsApp + business profile)
  if (entry && entry.status === 'connected' && entry.socket) {
    try {
      const check = await entry.socket.onWhatsApp(formatted)
      if (Array.isArray(check) && check.length > 0 && check[0].exists) {
        onWhatsApp = true
        if (check[0].jid) targetJid = check[0].jid
      }
    } catch {}

    if (onWhatsApp) {
      try {
        const biz: any = await entry.socket.getBusinessProfile(targetJid)
        const bizName =
          (typeof biz?.name === 'string' && biz.name.trim()) ||
          (typeof biz?.verified_name === 'string' && biz.verified_name.trim()) ||
          null
        if (bizName) {
          cacheContactName(entry, formatted, bizName)
          return { phone: formatted, name: bizName, onWhatsApp: true, source: 'whatsapp_business' }
        }
      } catch {}
    }
  }

  // 3. Open public metadata fallback (api.whatsapp.com / wa.me page og:title for named public profiles)
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3000)
    const res = await fetch(`https://api.whatsapp.com/send/?phone=${formatted}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      signal: controller.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      const html = await res.text()
      const ogTitleMatch =
        html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)
      const rawTitle = ogTitleMatch?.[1]?.trim() || ''
      if (
        rawTitle &&
        !/whatsapp/i.test(rawTitle) &&
        !/share on/i.test(rawTitle) &&
        !/^\+?\d[\d\s-]{6,}$/.test(rawTitle)
      ) {
        if (entry) cacheContactName(entry, formatted, rawTitle)
        return { phone: formatted, name: rawTitle, onWhatsApp: true, source: 'whatsapp_public' }
      }
    }
  } catch {}

  return { phone: formatted, name: null, onWhatsApp, source: null }
}

export async function sendBulkWhatsAppMessages(
  merchantId: string,
  recipients: Array<{ id: string; name?: string | null; phone: string }>,
  messageTemplate: string,
  storeName?: string
): Promise<{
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
}> {
  const entry = sessions.get(merchantId)
  if (!entry || entry.status !== 'connected' || !entry.socket) {
    throw new Error('واتساب المتجر غير متصل حالياً. اربطه أولاً من الداشبورد ← الفواتير ← ربط واتساب.')
  }

  const results: Array<{
    clientId: string
    phone: string
    name: string | null
    success: boolean
    error?: string
  }> = []

  let sentCount = 0
  let failedCount = 0

  for (let i = 0; i < recipients.length; i++) {
    const rec = recipients[i]
    const displayName = rec.name?.trim() || 'عميلنا العزيز'
    const personalized = messageTemplate
      .replace(/\{name\}|\{الاسم\}/gi, displayName)
      .replace(/\{store\}|\{المتجر\}/gi, storeName || '')

    try {
      await sendWhatsAppMessage(merchantId, rec.phone, personalized)
      sentCount++
      results.push({
        clientId: rec.id,
        phone: rec.phone,
        name: rec.name || null,
        success: true,
      })
    } catch (err: any) {
      failedCount++
      results.push({
        clientId: rec.id,
        phone: rec.phone,
        name: rec.name || null,
        success: false,
        error: err?.message || 'فشل الإرسال',
      })
    }

    if (i < recipients.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 900))
    }
  }

  return {
    total: recipients.length,
    sentCount,
    failedCount,
    results,
  }
}

export function restoreExistingWhatsAppSessions(): void {
  prisma.whatsAppAuthState
    .findMany({
      where: { keyId: 'creds' },
      select: { merchantId: true },
    })
    .then((rows) => {
      for (const row of rows) {
        if (row.merchantId) {
          connectWhatsApp(row.merchantId).catch(() => {})
        }
      }
    })
    .catch(() => {
      // ignore startup restore errors
    })
}
