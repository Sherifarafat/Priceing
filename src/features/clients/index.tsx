import * as React from 'react'
import {
  Contact,
  Plus,
  Search,
  MessageCircle,
  Send,
  Edit2,
  Trash2,
  XCircle,
  Phone,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { LanguageSwitch } from '@/components/language-switch'
import { PosShortcutButton } from '@/components/pos-shortcut-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSaaSStore } from '@/lib/saas-store'
import { useLang } from '@/lib/i18n'
import { api } from '@/lib/api-client'
import type { Client } from '@/types/saas'

interface BroadcastReport {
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
}

export function ClientsView() {
  const { dir, t, isAr } = useLang()
  const { currentUser, merchants, currencies } = useSaaSStore()

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN'
  const defaultMerchantId = currentUser.merchantId || merchants[0]?.id || ''
  const [selectedMerchantFilter, setSelectedMerchantFilter] = React.useState<string>(
    isSuperAdmin ? 'all' : defaultMerchantId
  )

  const activeMerchantId = isSuperAdmin
    ? selectedMerchantFilter !== 'all'
      ? selectedMerchantFilter
      : merchants[0]?.id || ''
    : defaultMerchantId
  const activeMerchant = merchants.find((m) => m.id === activeMerchantId) || merchants[0]
  const currency = currencies.find((c) => c.id === activeMerchant?.currencyId) || currencies[0]

  const [clients, setClients] = React.useState<Client[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [searchTerm, setSearchTerm] = React.useState('')
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())

  const [waStatus, setWaStatus] = React.useState<'disconnected' | 'connecting' | 'qr' | 'connected'>('disconnected')

  const [isFormOpen, setIsFormOpen] = React.useState(false)
  const [editingClient, setEditingClient] = React.useState<Client | null>(null)
  const [formMerchantId, setFormMerchantId] = React.useState(activeMerchantId)
  const [formPhone, setFormPhone] = React.useState('')
  const [formName, setFormName] = React.useState('')
  const [formNotes, setFormNotes] = React.useState('')
  const [isLookingUp, setIsLookingUp] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [refreshingClientId, setRefreshingClientId] = React.useState<string | null>(null)

  const [deletingClient, setDeletingClient] = React.useState<Client | null>(null)

  const [isBroadcastOpen, setIsBroadcastOpen] = React.useState(false)
  const [broadcastScope, setBroadcastScope] = React.useState<'selected' | 'all'>('all')
  const [broadcastMessage, setBroadcastMessage] = React.useState('')
  const [isBroadcasting, setIsBroadcasting] = React.useState(false)
  const [broadcastReport, setBroadcastReport] = React.useState<BroadcastReport | null>(null)

  const loadClients = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await api.clients.list({
        merchantId: isSuperAdmin ? selectedMerchantFilter : defaultMerchantId,
      })
      setClients(Array.isArray(data) ? data : [])
    } catch (err: any) {
      toast.error(err?.message || t('فشل تحميل قائمة العملاء', 'Failed to load clients'))
    } finally {
      setIsLoading(false)
    }
  }, [isSuperAdmin, selectedMerchantFilter, defaultMerchantId, t])

  const refreshWaStatus = React.useCallback(async () => {
    if (!activeMerchantId) return
    try {
      const snap = await api.whatsapp.getStatus(activeMerchantId)
      setWaStatus(snap.status)
    } catch {}
  }, [activeMerchantId])

  React.useEffect(() => {
    loadClients()
  }, [loadClients])

  React.useEffect(() => {
    refreshWaStatus()
  }, [refreshWaStatus])

  React.useEffect(() => {
    const validIds = new Set(clients.map((c) => c.id))
    setSelectedIds((prev) => {
      const next = new Set<string>()
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id)
      })
      return next.size === prev.size ? prev : next
    })
  }, [clients])

  const filteredClients = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return clients
    return clients.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.whatsappName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
    )
  }, [clients, searchTerm])

  const allVisibleSelected =
    filteredClients.length > 0 && filteredClients.every((c) => selectedIds.has(c.id))

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        filteredClients.forEach((c) => next.delete(c.id))
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        filteredClients.forEach((c) => next.add(c.id))
        return next
      })
    }
  }

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const openCreateModal = () => {
    setEditingClient(null)
    setFormMerchantId(activeMerchantId || merchants[0]?.id || '')
    setFormPhone('')
    setFormName('')
    setFormNotes('')
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEditModal = (client: Client) => {
    setEditingClient(client)
    setFormMerchantId(client.merchantId)
    setFormPhone(client.phone)
    setFormName(client.name || client.whatsappName || '')
    setFormNotes(client.notes || '')
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleLookupPhoneName = async () => {
    if (!formPhone.trim()) {
      toast.error(t('أدخل رقم الهاتف أولاً', 'Enter a phone number first'))
      return
    }
    setIsLookingUp(true)
    try {
      const res = await api.clients.lookup(formPhone.trim(), formMerchantId || activeMerchantId)
      if (res.name) {
        setFormName(res.name)
        toast.success(
          t(`تم جلب الاسم تلقائياً: "${res.name}" ✓`, `Name resolved automatically: "${res.name}" ✓`)
        )
      } else {
        toast.info(
          res.onWhatsApp
            ? t(
                'الرقم مسجل على واتساب لكن الاسم العام غير متاح — يمكنك كتابة الاسم يدوياً.',
                'Number is on WhatsApp, but no public display name was returned — please enter the name manually.'
              )
            : t(
                'لم يتم العثور على اسم مرتبط بهذا الرقم — يمكنك كتابته يدوياً.',
                'No name found for this number — please type it manually.'
              )
        )
      }
    } catch (err: any) {
      toast.error(err?.message || t('تعذر البحث عن الاسم', 'Name lookup failed'))
    } finally {
      setIsLookingUp(false)
    }
  }

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!formPhone.trim()) {
      setFormError(t('رقم الهاتف مطلوب.', 'Phone number is required.'))
      return
    }

    setIsSaving(true)
    try {
      if (editingClient) {
        const updated = await api.clients.update(editingClient.id, {
          name: formName.trim(),
          phone: formPhone.trim(),
          notes: formNotes.trim(),
        })
        setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
        toast.success(t('تم تحديث بيانات العميل بنجاح ✓', 'Client updated ✓'))
      } else {
        const created = await api.clients.create({
          merchantId: formMerchantId || activeMerchantId,
          phone: formPhone.trim(),
          name: formName.trim(),
          notes: formNotes.trim(),
        })
        setClients((prev) => [created, ...prev])
        toast.success(t('تمت إضافة العميل بنجاح ✓', 'Client added ✓'))
      }
      setIsFormOpen(false)
      setEditingClient(null)
    } catch (err: any) {
      setFormError(err?.message || t('حدث خطأ أثناء الحفظ', 'Failed to save client'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleRefreshRowName = async (client: Client) => {
    setRefreshingClientId(client.id)
    try {
      const res = await api.clients.lookupName(client.id)
      if (res.found && res.client) {
        setClients((prev) => prev.map((c) => (c.id === client.id ? res.client : c)))
        toast.success(t(`تم تحديث الاسم: ${res.name} ✓`, `Name updated: ${res.name} ✓`))
      } else {
        toast.info(
          t(
            'لم يتم العثور على اسم عام على واتساب لهذا الرقم — يمكنك تعديله يدوياً.',
            'No public WhatsApp name found for this number — you can edit it manually.'
          )
        )
      }
    } catch (err: any) {
      toast.error(err?.message || t('فشل جلب الاسم', 'Failed to lookup name'))
    } finally {
      setRefreshingClientId(null)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deletingClient) return
    try {
      await api.clients.delete(deletingClient.id)
      setClients((prev) => prev.filter((c) => c.id !== deletingClient.id))
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(deletingClient.id)
        return next
      })
      toast.success(t('تم حذف العميل', 'Client deleted'))
      setDeletingClient(null)
    } catch (err: any) {
      toast.error(err?.message || t('فشل حذف العميل', 'Failed to delete client'))
    }
  }

  const openBroadcastModal = (scope: 'selected' | 'all', singleClientId?: string) => {
    if (singleClientId) {
      setSelectedIds(new Set([singleClientId]))
      setBroadcastScope('selected')
    } else {
      setBroadcastScope(scope)
    }
    setBroadcastReport(null)
    if (!broadcastMessage.trim()) {
      setBroadcastMessage(
        isAr
          ? `أهلاً {name} 👋\nعندنا عروض جديدة مميزة في ${activeMerchant?.name || 'متجرنا'}!\nيسعدنا زيارتك في أي وقت 🌿`
          : `Hi {name} 👋\nWe have exciting new offers waiting for you at ${activeMerchant?.name || 'our store'}!\nVisit us anytime 🌿`
      )
    }
    refreshWaStatus()
    setIsBroadcastOpen(true)
  }

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!broadcastMessage.trim()) {
      toast.error(t('من فضلك اكتب نص الرسالة أولاً.', 'Please write a message first.'))
      return
    }
    if (waStatus !== 'connected') {
      toast.error(
        t(
          'واتساب المتجر غير متصل حالياً — قم بربطه أولاً من قسم الفواتير ← فواتير واتساب.',
          'Store WhatsApp is not connected — link it first from Invoices → WhatsApp Receipts.'
        )
      )
      return
    }
    if (broadcastScope === 'selected' && selectedIds.size === 0) {
      toast.error(t('اختر عميلاً واحداً على الأقل.', 'Select at least one client.'))
      return
    }

    setIsBroadcasting(true)
    setBroadcastReport(null)
    try {
      const report = await api.clients.bulkWhatsApp({
        merchantId: activeMerchantId,
        sendToAll: broadcastScope === 'all',
        clientIds: broadcastScope === 'selected' ? Array.from(selectedIds) : undefined,
        message: broadcastMessage.trim(),
      })
      setBroadcastReport(report)
      if (report.sentCount > 0) {
        toast.success(
          t(
            `تم إرسال الرسالة بنجاح إلى ${report.sentCount} من أصل ${report.total} عميل ✓`,
            `Sent message to ${report.sentCount} of ${report.total} clients ✓`
          )
        )
      } else {
        toast.error(t('لم يتم إرسال أي رسالة — راجع تفاصيل الأرقام.', 'No messages were delivered — check details.'))
      }
    } catch (err: any) {
      toast.error(err?.message || t('فشل إرسال الرسائل الجماعية', 'Bulk WhatsApp broadcast failed'))
    } finally {
      setIsBroadcasting(false)
    }
  }

  const quickTemplates = isAr
    ? [
        {
          label: 'عرض وخصم جديد',
          text: `أهلاً {name} 👋\nاستمتع بأقوى عروض وخصومات ${activeMerchant?.name || '{store}'} لفترة محدودة! 🎉\nنورنا في الفرع أو تواصل معنا لأي استفسار.`,
        },
        {
          label: 'شكر على الزيارة',
          text: `مرحباً {name} 🌿\nشكراً لزيارتك ${activeMerchant?.name || '{store}'}! يسعدنا دايماً خدمتك ونتمنى تكون تجربتك مميزة.`,
        },
        {
          label: 'تشكيلة جديدة',
          text: `أهلاً {name} ✨\nوصلت تشكيلة منتجات جديدة في ${activeMerchant?.name || '{store}'}. شرفنا بالزيارة واكتشف الجديد!`,
        },
      ]
    : [
        {
          label: 'Special Offer',
          text: `Hi {name} 👋\nEnjoy exclusive new discounts at ${activeMerchant?.name || '{store}'} for a limited time! 🎉`,
        },
        {
          label: 'Thank You',
          text: `Hello {name} 🌿\nThank you for shopping at ${activeMerchant?.name || '{store}'}! We appreciate your visit.`,
        },
        {
          label: 'New Arrivals',
          text: `Hi {name} ✨\nNew arrivals just landed at ${activeMerchant?.name || '{store}'}. Visit us to check them out!`,
        },
      ]

  return (
    <>
      <Header fixed>
        <div className='ms-auto flex items-center gap-2'>
          <PosShortcutButton />
          <LanguageSwitch />
          <ThemeSwitch />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='flex flex-1 flex-col gap-5 p-4 sm:p-6' dir={dir}>
        {/* Top Title & Action Bar */}
        <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div>
            <div className='flex items-center gap-2 flex-wrap'>
              <h1 className='text-2xl font-bold tracking-tight text-foreground'>
                {t('العملاء', 'Clients')}
              </h1>
              <Badge variant='outline' className='text-xs font-mono font-bold bg-muted/50'>
                {clients.length} {t('عميل', 'Clients')}
              </Badge>
              {selectedIds.size > 0 && (
                <Badge variant='secondary' className='text-xs font-bold'>
                  {t(`تم تحديد ${selectedIds.size}`, `${selectedIds.size} selected`)}
                </Badge>
              )}
            </div>
            <p className='text-xs text-muted-foreground mt-1'>
              {t(
                'يُضاف كل عميل تلقائياً بدون تكرار عند إصدار أي فاتورة برقم هاتف، مع إمكانية إرسال رسائل واتساب جماعية لكل العملاء أو لمجموعة محددة.',
                'Clients are auto-captured without duplicates whenever an invoice includes a phone number, with bulk WhatsApp campaigns for all or selected clients.'
              )}
            </p>
          </div>

          <div className='flex items-center gap-2 flex-wrap shrink-0'>
            {selectedIds.size > 0 && (
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => openBroadcastModal('selected')}
                className='gap-1.5 h-9 px-3.5 rounded-lg font-semibold cursor-pointer'
              >
                <MessageCircle className='size-4' />
                <span>
                  {t(`واتساب للمحددين (${selectedIds.size})`, `WhatsApp Selected (${selectedIds.size})`)}
                </span>
              </Button>
            )}

            <Button
              type='button'
              size='sm'
              variant='outline'
              disabled={clients.length === 0}
              onClick={() => openBroadcastModal('all')}
              className='gap-1.5 h-9 px-3.5 rounded-lg font-semibold cursor-pointer'
            >
              <Send className='size-4' />
              <span>{t(`رسالة واتساب جماعية (${clients.length})`, `Bulk WhatsApp (${clients.length})`)}</span>
            </Button>

            <Button
              type='button'
              size='sm'
              onClick={openCreateModal}
              className='gap-1.5 h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-xs cursor-pointer'
            >
              <Plus className='size-4' />
              <span>{t('إضافة عميل', 'Add Client')}</span>
            </Button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className='flex flex-col sm:flex-row items-center gap-3'>
          <div className='relative w-full sm:w-80'>
            <Search className='size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
            <Input
              placeholder={t('ابحث باسم العميل أو رقم الهاتف...', 'Search by client name or phone...')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className='ps-9 pe-8 h-9 text-xs rounded-lg bg-card border-border/80'
            />
            {searchTerm && (
              <button
                type='button'
                onClick={() => setSearchTerm('')}
                className='absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer'
              >
                <XCircle className='size-4' />
              </button>
            )}
          </div>

          <div className='flex items-center gap-2 w-full sm:w-auto ms-auto flex-wrap'>
            {isSuperAdmin && (
              <select
                value={selectedMerchantFilter}
                onChange={(e) => setSelectedMerchantFilter(e.target.value)}
                className='h-9 rounded-lg border border-border/80 bg-card px-3 text-xs text-foreground font-medium'
              >
                <option value='all'>{t('كل المتاجر', 'All Merchants')}</option>
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}

            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={loadClients}
              disabled={isLoading}
              className='h-9 px-3 rounded-lg text-xs gap-1.5 cursor-pointer'
            >
              <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t('تحديث', 'Refresh')}</span>
            </Button>
          </div>
        </div>

        {/* Clients Data Table */}
        <Card className='border-border/80 shadow-xs overflow-hidden bg-card rounded-xl'>
          <div className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow className='border-b border-border/70 bg-muted/40 hover:bg-muted/40'>
                  <TableHead className='w-10 ps-4'>
                    <input
                      type='checkbox'
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label={t('تحديد كل العملاء', 'Select all clients')}
                      className='size-4 rounded border-border accent-primary cursor-pointer'
                    />
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground'>
                    {t('العميل', 'Client')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground'>
                    {t('رقم الهاتف / واتساب', 'Phone / WhatsApp')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground text-center'>
                    {t('عدد الفواتير', 'Orders')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground text-center'>
                    {t('إجمالي المشتريات', 'Total Spent')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground'>
                    {t('آخر فاتورة', 'Last Visit')}
                  </TableHead>
                  <TableHead className='pe-5 py-3.5 text-xs font-semibold text-foreground text-end'>
                    {t('إجراءات', 'Actions')}
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading && clients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='h-44 text-center text-muted-foreground text-xs'>
                      <Loader2 className='size-6 animate-spin mx-auto mb-2 opacity-60' />
                      <p>{t('جاري تحميل العملاء...', 'Loading clients...')}</p>
                    </TableCell>
                  </TableRow>
                ) : filteredClients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='h-48 text-center text-muted-foreground text-xs'>
                      <Contact className='size-9 mx-auto mb-2 opacity-25' />
                      <p className='font-semibold text-foreground'>
                        {t('لا يوجد عملاء مسجلين بعد', 'No clients registered yet')}
                      </p>
                      <p className='text-[11px] mt-1'>
                        {t(
                          'أصدر فاتورة من نقطة البيع برقم هاتف العميل أو أضف عميلاً يدوياً ليظهر هنا فوراً.',
                          'Issue a POS invoice with a customer phone or add a client manually to see them here.'
                        )}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredClients.map((client) => {
                    const isChecked = selectedIds.has(client.id)
                    const displayName = client.name || client.whatsappName || ''
                    const initials = displayName ? displayName.charAt(0).toUpperCase() : '#'
                    return (
                      <TableRow
                        key={client.id}
                        className={`border-b border-border/50 transition-colors ${
                          isChecked ? 'bg-muted/50' : 'hover:bg-muted/30'
                        }`}
                      >
                        <TableCell className='ps-4'>
                          <input
                            type='checkbox'
                            checked={isChecked}
                            onChange={() => toggleSelectOne(client.id)}
                            aria-label={displayName || client.phone}
                            className='size-4 rounded border-border accent-primary cursor-pointer'
                          />
                        </TableCell>

                        <TableCell className='py-3.5'>
                          <div className='flex items-center gap-3'>
                            <div className='size-9 rounded-full bg-muted border border-border/70 text-foreground font-bold text-xs flex items-center justify-center shrink-0'>
                              {initials}
                            </div>
                            <div className='min-w-0'>
                              <div className='flex items-center gap-1.5'>
                                <span className='font-semibold text-xs text-foreground truncate max-w-[200px]'>
                                  {displayName || (
                                    <span className='italic text-muted-foreground font-normal'>
                                      {t('عميل بدون اسم', 'Unnamed Client')}
                                    </span>
                                  )}
                                </span>
                                {client.whatsappName && !client.name && (
                                  <Badge variant='outline' className='text-[9px] px-1.5 py-0 h-4'>
                                    WA
                                  </Badge>
                                )}
                              </div>
                              {client.notes && (
                                <p className='text-[11px] text-muted-foreground truncate max-w-[220px]'>
                                  {client.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className='py-3.5'>
                          <div className='inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground' dir='ltr'>
                            <Phone className='size-3 text-muted-foreground shrink-0' />
                            <span>+{client.phone}</span>
                          </div>
                        </TableCell>

                        <TableCell className='py-3.5 text-center'>
                          <Badge variant='secondary' className='font-mono text-xs font-bold'>
                            {client.totalOrders || 0}
                          </Badge>
                        </TableCell>

                        <TableCell className='py-3.5 text-center'>
                          <span className='font-mono text-xs font-bold text-foreground' dir='ltr'>
                            {currency.symbol} {Number(client.totalSpent || 0).toFixed(2)}
                          </span>
                        </TableCell>

                        <TableCell className='py-3.5 text-xs text-muted-foreground'>
                          {client.lastOrderAt
                            ? new Date(client.lastOrderAt).toLocaleDateString(
                                isAr ? 'ar-EG' : 'en-GB',
                                { day: '2-digit', month: 'short', year: 'numeric' }
                              )
                            : t('—', '—')}
                        </TableCell>

                        <TableCell className='pe-5 py-3.5 text-end'>
                          <div className='inline-flex items-center gap-1'>
                            <Button
                              type='button'
                              size='icon'
                              variant='ghost'
                              className='size-8 cursor-pointer'
                              onClick={() => openBroadcastModal('selected', client.id)}
                              title={t('إرسال رسالة واتساب', 'Send WhatsApp message')}
                            >
                              <MessageCircle className='size-3.5' />
                            </Button>

                            <Button
                              type='button'
                              size='icon'
                              variant='ghost'
                              className='size-8 cursor-pointer'
                              disabled={refreshingClientId === client.id}
                              onClick={() => handleRefreshRowName(client)}
                              title={t('جلب الاسم من واتساب تلقائياً', 'Auto-lookup name from WhatsApp')}
                            >
                              {refreshingClientId === client.id ? (
                                <Loader2 className='size-3.5 animate-spin' />
                              ) : (
                                <Sparkles className='size-3.5' />
                              )}
                            </Button>

                            <Button
                              type='button'
                              size='icon'
                              variant='ghost'
                              className='size-8 cursor-pointer'
                              onClick={() => openEditModal(client)}
                              title={t('تعديل بيانات العميل', 'Edit client')}
                            >
                              <Edit2 className='size-3.5' />
                            </Button>

                            <Button
                              type='button'
                              size='icon'
                              variant='ghost'
                              className='size-8 text-muted-foreground hover:text-destructive cursor-pointer'
                              onClick={() => setDeletingClient(client)}
                              title={t('حذف العميل', 'Delete client')}
                            >
                              <Trash2 className='size-3.5' />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </Main>

      {/* ── Add / Edit Client Dialog ── */}
      <Dialog open={isFormOpen} onOpenChange={(open) => !open && setIsFormOpen(false)}>
        <DialogContent className='max-w-md' dir={dir}>
          <form onSubmit={handleSaveClient}>
            <DialogHeader className='text-start'>
              <DialogTitle>
                {editingClient ? t('تعديل بيانات العميل', 'Edit Client') : t('إضافة عميل جديد', 'Add New Client')}
              </DialogTitle>
              <DialogDescription className='text-xs'>
                {t(
                  'أدخل رقم هاتف العميل واضغط "جلب الاسم" لمحاولة التعرف على اسمه تلقائياً أو اكتبه يدوياً.',
                  'Enter the client phone number and click "Lookup" to auto-resolve their name or enter it manually.'
                )}
              </DialogDescription>
            </DialogHeader>

            {formError && (
              <div className='my-3 rounded-lg bg-destructive/15 p-2.5 text-xs text-destructive font-medium'>
                {formError}
              </div>
            )}

            <div className='space-y-3.5 my-4 text-xs'>
              {isSuperAdmin && !editingClient && merchants.length > 0 && (
                <div>
                  <label className='font-semibold block mb-1'>{t('المتجر', 'Merchant')}</label>
                  <select
                    value={formMerchantId}
                    onChange={(e) => setFormMerchantId(e.target.value)}
                    className='w-full h-9 rounded-md border bg-background px-3 text-xs text-foreground'
                  >
                    {merchants.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className='font-semibold block mb-1'>
                  {t('رقم الهاتف / واتساب *', 'Phone / WhatsApp Number *')}
                </label>
                <div className='flex items-center gap-2'>
                  <Input
                    required
                    type='tel'
                    dir='ltr'
                    placeholder='010XXXXXXXX'
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className='font-mono text-xs flex-1'
                  />
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={isLookingUp || !formPhone.trim()}
                    onClick={handleLookupPhoneName}
                    className='h-9 px-3 text-xs gap-1.5 shrink-0 cursor-pointer'
                  >
                    {isLookingUp ? (
                      <Loader2 className='size-3.5 animate-spin' />
                    ) : (
                      <Sparkles className='size-3.5' />
                    )}
                    <span>{t('جلب الاسم', 'Lookup')}</span>
                  </Button>
                </div>
              </div>

              <div>
                <label className='font-semibold block mb-1'>{t('اسم العميل', 'Client Name')}</label>
                <Input
                  placeholder={t('مثال: أحمد محمد', 'e.g. Ahmed Mohamed')}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className='text-xs'
                />
              </div>

              <div>
                <label className='font-semibold block mb-1'>{t('ملاحظات (اختياري)', 'Notes (Optional)')}</label>
                <textarea
                  rows={2}
                  placeholder={t('عميل VIP، يفضل التواصل واتساب...', 'VIP customer, prefers WhatsApp...')}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className='w-full rounded-md border bg-background p-2.5 text-xs text-foreground'
                />
              </div>
            </div>

            <DialogFooter className='gap-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setIsFormOpen(false)}
                className='cursor-pointer'
              >
                {t('إلغاء', 'Cancel')}
              </Button>
              <Button type='submit' size='sm' disabled={isSaving} className='cursor-pointer'>
                {isSaving
                  ? t('جاري الحفظ...', 'Saving...')
                  : editingClient
                    ? t('حفظ التعديلات', 'Save Changes')
                    : t('إضافة العميل', 'Add Client')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Bulk WhatsApp Broadcast Dialog ── */}
      <Dialog open={isBroadcastOpen} onOpenChange={(open) => !open && !isBroadcasting && setIsBroadcastOpen(false)}>
        <DialogContent className='sm:max-w-xl max-h-[90vh] overflow-y-auto' dir={dir}>
          <form onSubmit={handleSendBroadcast}>
            <DialogHeader className='text-start'>
              <DialogTitle className='flex items-center justify-between gap-2'>
                <span className='flex items-center gap-2'>
                  <MessageCircle className='size-5' />
                  <span>{t('إرسال رسالة واتساب جماعية', 'Bulk WhatsApp Broadcast')}</span>
                </span>
                {waStatus === 'connected' ? (
                  <Badge variant='outline' className='text-[11px] bg-emerald-500/15 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/30 me-6'>
                    {t('واتساب متصل ✓', 'WhatsApp Connected ✓')}
                  </Badge>
                ) : (
                  <Badge variant='outline' className='text-[11px] text-amber-600 dark:text-amber-400 border-amber-500/30 me-6'>
                    {t('واتساب غير مربوط', 'Not Connected')}
                  </Badge>
                )}
              </DialogTitle>
              <DialogDescription className='text-xs'>
                {t(
                  'أرسل رسالة تسويقية أو إشعاراً لكل العملاء المسجلين أو للمجموعة التي حددتها. استخدم {name} لوضع اسم كل عميل تلقائياً.',
                  'Send a message or offer to all registered clients or your selected group. Use {name} to personalize each message.'
                )}
              </DialogDescription>
            </DialogHeader>

            {waStatus !== 'connected' && (
              <div className='my-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex items-center justify-between gap-2'>
                <div className='flex items-center gap-2 text-amber-700 dark:text-amber-300'>
                  <AlertTriangle className='size-4 shrink-0' />
                  <span>
                    {t(
                      'يجب ربط واتساب المتجر أولاً قبل إرسال الرسائل الجماعية.',
                      'Connect store WhatsApp first before sending bulk messages.'
                    )}
                  </span>
                </div>
                <Button asChild size='sm' variant='outline' className='h-7 text-[11px] shrink-0'>
                  <Link to='/invoices/whatsapp'>{t('ربط واتساب', 'Link WhatsApp')}</Link>
                </Button>
              </div>
            )}

            <div className='space-y-4 my-4 text-xs'>
              <div>
                <label className='font-semibold block mb-2'>
                  {t('المستلمون:', 'Recipients:')}
                </label>
                <div className='grid grid-cols-2 gap-2.5'>
                  <button
                    type='button'
                    onClick={() => setBroadcastScope('all')}
                    className={`p-3 rounded-xl border text-start transition-all flex items-center gap-2.5 cursor-pointer ${
                      broadcastScope === 'all'
                        ? 'border-2 border-foreground bg-muted/60 font-bold'
                        : 'border-border bg-card hover:bg-muted/30'
                    }`}
                  >
                    <Users className='size-4 shrink-0' />
                    <div>
                      <div className='text-xs font-bold'>{t('كل العملاء المسجلين', 'All Clients')}</div>
                      <div className='text-[11px] text-muted-foreground font-mono'>
                        {clients.length} {t('عميل', 'clients')}
                      </div>
                    </div>
                  </button>

                  <button
                    type='button'
                    disabled={selectedIds.size === 0}
                    onClick={() => setBroadcastScope('selected')}
                    className={`p-3 rounded-xl border text-start transition-all flex items-center gap-2.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      broadcastScope === 'selected'
                        ? 'border-2 border-foreground bg-muted/60 font-bold'
                        : 'border-border bg-card hover:bg-muted/30'
                    }`}
                  >
                    <UserCheck className='size-4 shrink-0' />
                    <div>
                      <div className='text-xs font-bold'>{t('العملاء المحددين فقط', 'Selected Only')}</div>
                      <div className='text-[11px] text-muted-foreground font-mono'>
                        {selectedIds.size} {t('عميل', 'selected')}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className='font-semibold block mb-1.5 text-muted-foreground'>
                  {t('قوالب سريعة:', 'Quick templates:')}
                </label>
                <div className='flex items-center gap-1.5 flex-wrap'>
                  {quickTemplates.map((tpl) => (
                    <button
                      key={tpl.label}
                      type='button'
                      onClick={() => setBroadcastMessage(tpl.text)}
                      className='px-2.5 py-1 rounded-lg bg-muted hover:bg-muted/80 text-[11px] font-semibold text-foreground cursor-pointer transition-colors'
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className='flex items-center justify-between mb-1'>
                  <label className='font-semibold'>{t('نص الرسالة *', 'Message Text *')}</label>
                  <span className='text-[10px] text-muted-foreground font-mono'>
                    {'{name}'} • {'{store}'}
                  </span>
                </div>
                <textarea
                  rows={5}
                  required
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder={t('اكتب رسالتك للعملاء هنا...', 'Write your message to clients here...')}
                  className='w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground leading-relaxed outline-none focus:border-foreground'
                />
              </div>

              {broadcastReport && (
                <div className='rounded-xl border border-border bg-muted/30 p-3.5 space-y-2'>
                  <div className='flex items-center justify-between text-xs font-bold'>
                    <span className='flex items-center gap-1.5 text-emerald-600 dark:text-[#3EEA85]'>
                      <CheckCircle2 className='size-4' />
                      {t(`نجح الإرسال: ${broadcastReport.sentCount}`, `Delivered: ${broadcastReport.sentCount}`)}
                    </span>
                    {broadcastReport.failedCount > 0 && (
                      <span className='text-rose-600 dark:text-rose-400'>
                        {t(`فشل: ${broadcastReport.failedCount}`, `Failed: ${broadcastReport.failedCount}`)}
                      </span>
                    )}
                  </div>
                  {broadcastReport.results.some((r) => !r.success) && (
                    <div className='max-h-28 overflow-y-auto space-y-1 pt-1 border-t border-border/60'>
                      {broadcastReport.results
                        .filter((r) => !r.success)
                        .map((r) => (
                          <div key={r.clientId} className='text-[11px] text-rose-600 dark:text-rose-400 flex justify-between gap-2'>
                            <span className='font-mono' dir='ltr'>+{r.phone}</span>
                            <span className='truncate'>{r.error}</span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter className='gap-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={isBroadcasting}
                onClick={() => setIsBroadcastOpen(false)}
                className='cursor-pointer'
              >
                {t('إغلاق', 'Close')}
              </Button>
              <Button
                type='submit'
                size='sm'
                disabled={isBroadcasting || waStatus !== 'connected'}
                className='gap-1.5 cursor-pointer'
              >
                {isBroadcasting ? (
                  <>
                    <Loader2 className='size-3.5 animate-spin' />
                    <span>{t('جاري الإرسال...', 'Sending...')}</span>
                  </>
                ) : (
                  <>
                    <Send className='size-3.5' />
                    <span>
                      {broadcastScope === 'all'
                        ? t(`إرسال لكل العملاء (${clients.length})`, `Send to All (${clients.length})`)
                        : t(`إرسال للمحددين (${selectedIds.size})`, `Send to Selected (${selectedIds.size})`)}
                    </span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Delete Client Confirm Dialog ── */}
      <Dialog open={!!deletingClient} onOpenChange={(open) => !open && setDeletingClient(null)}>
        <DialogContent className='max-w-sm' dir={dir}>
          <DialogHeader className='text-start'>
            <DialogTitle>{t('حذف العميل؟', 'Delete Client?')}</DialogTitle>
            <DialogDescription className='text-xs'>
              {t(
                `هل أنت متأكد من حذف العميل ${deletingClient?.name || `+${deletingClient?.phone}`}؟ لن تتأثر الفواتير السابقة.`,
                `Are you sure you want to delete ${deletingClient?.name || `+${deletingClient?.phone}`}? Past invoices will remain untouched.`
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2'>
            <Button variant='outline' size='sm' onClick={() => setDeletingClient(null)}>
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button variant='destructive' size='sm' onClick={handleDeleteConfirm}>
              {t('حذف', 'Delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

