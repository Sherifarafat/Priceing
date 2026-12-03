import * as React from 'react'
import { BrandLoader } from '@/components/brand-loader'
import {
  FileText,
  Plus,
  Search,
  Eye,
  Trash2,
  QrCode,
  DollarSign,
  CheckCircle2,
  Clock,
  ArrowLeftRight,
  XCircle,
  CreditCard,
  Coins,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  ShieldCheck,
  Zap,
  SlidersHorizontal,
  X,
  Store,
  Split,
  Download,
  FileSpreadsheet,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { LanguageSwitch } from '@/components/language-switch'
import { PosShortcutButton } from '@/components/pos-shortcut-button'
import { TableLoadingRows } from '@/components/global-loading-bar'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useSaaSStore } from '@/lib/saas-store'
import { useLang } from '@/lib/i18n'
import { api } from '@/lib/api-client'
import { exportRowsToCsv, exportRowsToExcel } from '@/lib/export-utils'
import { PosReturnModal } from '@/features/pos/components/pos-return-modal'
import { InvoiceDetailsSideSheet } from './components/invoice-details-side-sheet'
import { LimeDateRangePicker, type DateRangeValue } from './components/lime-date-range-picker'
import { Invoice, InvoiceStatus, InvoicePaymentMethod, ReturnPolicy } from '@/types/saas'
import { toast } from 'sonner'

export function InvoicesView() {
  const { isAr, dir, t } = useLang()
  const {
    isLoadingData,
    hasLoadedOnce,
    invoices,
    merchants,
    branches,
    products,
    fees,
    invoiceTemplate,
    currentUser,
    createInvoice,
    deleteInvoice,
    fetchInvoices,
    fetchInvoiceTemplate,
    fetchFromBackend,
  } = useSaaSStore()

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN'
  const merchantId = currentUser.merchantId || merchants[0]?.id || ''

  // Comprehensive Filters (every field in an invoice)
  const [selectedMerchantId, setSelectedMerchantId] = React.useState('all')
  const [selectedBranchId, setSelectedBranchId] = React.useState('all')
  const [selectedStatus, setSelectedStatus] = React.useState('all')
  const [selectedPaymentMethod, setSelectedPaymentMethod] = React.useState('all')
  const [selectedDayOfWeek, setSelectedDayOfWeek] = React.useState('all')
  const [selectedProductFilter, setSelectedProductFilter] = React.useState('all')
  const [dateRange, setDateRange] = React.useState<DateRangeValue>({ from: null, to: null })
  const [minAmount, setMinAmount] = React.useState('')
  const [maxAmount, setMaxAmount] = React.useState('')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [showMoreFilters, setShowMoreFilters] = React.useState(false)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)

  // Dialogs
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [viewingInvoice, setViewingInvoice] = React.useState<Invoice | null>(null)
  const [deletingInvoice, setDeletingInvoice] = React.useState<Invoice | null>(null)
  const [returningInvoice, setReturningInvoice] = React.useState<Invoice | null>(null)

  // Merchant Return Policy State
  const [isPolicyOpen, setIsPolicyOpen] = React.useState(false)
  const [isSavingPolicy, setIsSavingPolicy] = React.useState(false)
  const [returnPolicy, setReturnPolicy] = React.useState<ReturnPolicy>({
    returnPolicyDays: 14,
    allowPartialReturn: true,
    returnPolicyNotes: '',
  })
  const [policyDaysInput, setPolicyDaysInput] = React.useState('14')
  const [policyAllowPartial, setPolicyAllowPartial] = React.useState(true)
  const [policyNotesInput, setPolicyNotesInput] = React.useState('')
  const [policyRequirePin, setPolicyRequirePin] = React.useState(true)
  const [policyManagerPinInput, setPolicyManagerPinInput] = React.useState('0000')

  const policyMerchantId = isSuperAdmin
    ? selectedMerchantId !== 'all'
      ? selectedMerchantId
      : merchants[0]?.id || ''
    : merchantId

  React.useEffect(() => {
    if (!policyMerchantId) return
    let cancelled = false
    api.invoices
      .getReturnPolicy(policyMerchantId)
      .then((pol) => {
        if (!cancelled && pol) {
          setReturnPolicy(pol)
          setPolicyDaysInput(String(pol.returnPolicyDays ?? 14))
          setPolicyAllowPartial(pol.allowPartialReturn !== false)
          setPolicyNotesInput(pol.returnPolicyNotes || '')
          setPolicyRequirePin(pol.requireManagerPin !== false)
          if (pol.managerPin) setPolicyManagerPinInput(pol.managerPin)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [policyMerchantId])

  const handleSaveReturnPolicy = async (e: React.FormEvent) => {
    e.preventDefault()
    const days = Math.max(0, Math.min(365, Math.floor(Number(policyDaysInput) || 0)))
    const cleanPin = policyManagerPinInput.replace(/\D/g, '').trim()
    if (policyRequirePin && (cleanPin.length < 4 || cleanPin.length > 6)) {
      toast.error(
        t(
          'الرقم السري لمدير الفرع يجب أن يتكون من 4 إلى 6 أرقام',
          'Branch Manager PIN must be 4 to 6 digits'
        )
      )
      return
    }
    setIsSavingPolicy(true)
    try {
      const saved = await api.invoices.saveReturnPolicy({
        merchantId: policyMerchantId,
        returnPolicyDays: days,
        allowPartialReturn: policyAllowPartial,
        returnPolicyNotes: policyNotesInput.trim(),
        requireManagerPin: policyRequirePin,
        managerPin: cleanPin || undefined,
      })
      setReturnPolicy(saved)
      setPolicyDaysInput(String(saved.returnPolicyDays))
      if (saved.managerPin) setPolicyManagerPinInput(saved.managerPin)
      setIsPolicyOpen(false)
      toast.success(
        t(
          `تم حفظ سياسة المرتجع (${saved.returnPolicyDays} يوم) بنجاح ✓`,
          `Return policy (${saved.returnPolicyDays} days) saved ✓`
        )
      )
    } catch (err: any) {
      toast.error(err?.message || t('فشل حفظ سياسة المرتجع', 'Failed to save return policy'))
    } finally {
      setIsSavingPolicy(false)
    }
  }

  // Issue Invoice Form State
  const [targetMerchantId, setTargetMerchantId] = React.useState(merchantId)
  const [targetBranchId, setTargetBranchId] = React.useState('')
  const [customerName, setCustomerName] = React.useState('')
  const [customerPhone, setCustomerPhone] = React.useState('')
  const [customerTaxNo, setCustomerTaxNo] = React.useState('')
  const [paymentMethod, setPaymentMethod] = React.useState<InvoicePaymentMethod>('CASH')
  const [invoiceStatus, setInvoiceStatus] = React.useState<InvoiceStatus>('PAID')
  const [notes, setNotes] = React.useState('')
  const [selectedProductIds, setSelectedProductIds] = React.useState<
    Array<{ productId: string; qty: number }>
  >([])
  const [selectedFeeIds, setSelectedFeeIds] = React.useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  React.useEffect(() => {
    fetchInvoices()
    fetchInvoiceTemplate(targetMerchantId)
  }, [fetchInvoices, fetchInvoiceTemplate, targetMerchantId])

  // Filter products by merchant
  const availableProducts = products.filter(
    (p) => p.merchantId === (isSuperAdmin && targetMerchantId ? targetMerchantId : merchantId)
  )
  const availableBranches = branches.filter(
    (b) => b.merchantId === (isSuperAdmin && targetMerchantId ? targetMerchantId : merchantId)
  )
  const availableFees = fees.filter(
    (f) => !f.merchantId || f.merchantId === (isSuperAdmin && targetMerchantId ? targetMerchantId : merchantId)
  )

  const openCreateDialog = () => {
    setTargetMerchantId(isSuperAdmin ? (merchants[0]?.id || '') : merchantId)
    setTargetBranchId(availableBranches[0]?.id || '')
    setCustomerName('')
    setCustomerPhone('')
    setCustomerTaxNo('')
    setPaymentMethod('CASH')
    setInvoiceStatus('PAID')
    setNotes('')
    setSelectedFeeIds(availableFees.filter((f) => f.status === 'Active').map((f) => f.id))
    if (availableProducts.length > 0) {
      setSelectedProductIds([{ productId: availableProducts[0].id, qty: 1 }])
    } else {
      setSelectedProductIds([])
    }
    setIsCreateOpen(true)
  }

  // Calculate totals for issue dialog
  const calculatedItems = selectedProductIds.map((item) => {
    const prod = availableProducts.find((p) => p.id === item.productId)
    const unitPrice = prod?.price || 0
    const totalPrice = unitPrice * item.qty
    return {
      productId: prod?.id,
      productName: prod?.name || 'Custom Item',
      barcode: prod?.barcode,
      quantity: item.qty,
      unitPrice,
      totalPrice,
      feeIds: prod?.feeIds || [],
    }
  })

  const formSubtotal = calculatedItems.reduce((acc, it) => acc + it.totalPrice, 0)

  // Calculate fees total
  let formFeesTotal = 0
  selectedFeeIds.forEach((fid) => {
    const fee = availableFees.find((f) => f.id === fid)
    if (fee) {
      if (fee.type === 'PERCENTAGE') {
        formFeesTotal += (formSubtotal * fee.value) / 100
      } else {
        formFeesTotal += fee.value
      }
    }
  })

  const formGrandTotal = formSubtotal + formFeesTotal

  const handleIssueInvoice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (calculatedItems.length === 0) {
      toast.error('Please add at least one product to the invoice')
      return
    }

    setIsSubmitting(true)
    try {
      await createInvoice({
        merchantId: isSuperAdmin ? targetMerchantId : merchantId,
        branchId: targetBranchId || null,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        customerTaxNo: customerTaxNo.trim() || undefined,
        paymentMethod,
        status: invoiceStatus,
        subtotal: formSubtotal,
        taxTotal: 0,
        feesTotal: formFeesTotal,
        discountTotal: 0,
        grandTotal: formGrandTotal,
        appliedFees: selectedFeeIds,
        notes: notes.trim() || undefined,
        items: calculatedItems,
      })

      toast.success('Invoice issued successfully!')
      setIsCreateOpen(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to issue invoice')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (deletingInvoice) {
      await deleteInvoice(deletingInvoice.id)
      toast.success(`Invoice "${deletingInvoice.invoiceNumber}" deleted`)
      setDeletingInvoice(null)
    }
  }

  // Unique product/item names appearing in scoped invoices for the Product filter dropdown
  const filterableProductOptions = React.useMemo(() => {
    const names = new Set<string>()
    for (const inv of invoices || []) {
      const matchM = isSuperAdmin
        ? selectedMerchantId === 'all' || inv.merchantId === selectedMerchantId
        : inv.merchantId === merchantId
      if (!matchM) continue
      for (const it of inv.items || []) {
        if (it.productName?.trim()) names.add(it.productName.trim())
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b))
  }, [invoices, isSuperAdmin, selectedMerchantId, merchantId])

  const activeFilterCount = React.useMemo(() => {
    let count = 0
    if (searchQuery.trim()) count++
    if (isSuperAdmin && selectedMerchantId !== 'all') count++
    if (!currentUser.branchId && selectedBranchId !== 'all') count++
    if (selectedStatus !== 'all') count++
    if (selectedPaymentMethod !== 'all') count++
    if (selectedDayOfWeek !== 'all') count++
    if (selectedProductFilter !== 'all') count++
    if (dateRange.from || dateRange.to) count++
    if (minAmount.trim() !== '') count++
    if (maxAmount.trim() !== '') count++
    return count
  }, [
    searchQuery,
    isSuperAdmin,
    selectedMerchantId,
    currentUser.branchId,
    selectedBranchId,
    selectedStatus,
    selectedPaymentMethod,
    selectedDayOfWeek,
    selectedProductFilter,
    dateRange,
    minAmount,
    maxAmount,
  ])

  const resetAllFilters = () => {
    setSelectedMerchantId('all')
    setSelectedBranchId('all')
    setSelectedStatus('all')
    setSelectedPaymentMethod('all')
    setSelectedDayOfWeek('all')
    setSelectedProductFilter('all')
    setDateRange({ from: null, to: null })
    setMinAmount('')
    setMaxAmount('')
    setSearchQuery('')
  }

  // Filter invoices across ALL invoice attributes
  const filteredInvoices = (invoices || []).filter((inv) => {
    const matchesMerchant = isSuperAdmin
      ? selectedMerchantId === 'all' || inv.merchantId === selectedMerchantId
      : inv.merchantId === merchantId

    const matchesBranch = currentUser.branchId
      ? inv.branchId === currentUser.branchId
      : selectedBranchId === 'all' || inv.branchId === selectedBranchId

    const matchesStatus =
      selectedStatus === 'all' || inv.status === selectedStatus

    const matchesPayment =
      selectedPaymentMethod === 'all' ||
      inv.paymentMethod === selectedPaymentMethod ||
      (selectedPaymentMethod === 'QR' && (inv.paymentMethod === 'QR' || inv.paymentMethod === 'QR_SCAN'))

    const invDate = new Date(inv.issuedAt)

    // Day of week filter (0 = Sunday ... 6 = Saturday)
    const matchesDayOfWeek =
      selectedDayOfWeek === 'all' || String(invDate.getDay()) === selectedDayOfWeek

    // Inclusive Date Range filter (From 00:00:00 -> To 23:59:59.999)
    let matchesDateRange = true
    if (dateRange.from || dateRange.to) {
      const startRef = dateRange.from || dateRange.to!
      const endRef = dateRange.to || dateRange.from!
      const startTs = new Date(
        startRef.getFullYear(),
        startRef.getMonth(),
        startRef.getDate(),
        0,
        0,
        0,
        0
      ).getTime()
      const endTs = new Date(
        endRef.getFullYear(),
        endRef.getMonth(),
        endRef.getDate(),
        23,
        59,
        59,
        999
      ).getTime()
      const invTs = invDate.getTime()
      matchesDateRange = invTs >= startTs && invTs <= endTs
    }

    // Product / Item filter
    const matchesProduct =
      selectedProductFilter === 'all' ||
      (inv.items || []).some((it) => it.productName?.trim() === selectedProductFilter)

    // Amount range filter
    const totalNum = Number(inv.grandTotal || 0)
    const minVal = minAmount.trim() !== '' ? parseFloat(minAmount) : null
    const maxVal = maxAmount.trim() !== '' ? parseFloat(maxAmount) : null
    const matchesMin = minVal === null || Number.isNaN(minVal) || totalNum >= minVal
    const matchesMax = maxVal === null || Number.isNaN(maxVal) || totalNum <= maxVal

    // Universal Search across invoice #, customer name/phone/taxNo, notes/ref, returnReason, item names & barcodes
    const q = searchQuery.trim().toLowerCase()
    const branchObj = branches.find((b) => b.id === inv.branchId)
    const matchesSearch =
      !q ||
      inv.invoiceNumber.toLowerCase().includes(q) ||
      (inv.customerName && inv.customerName.toLowerCase().includes(q)) ||
      (inv.customerPhone && inv.customerPhone.toLowerCase().includes(q)) ||
      (inv.customerTaxNo && inv.customerTaxNo.toLowerCase().includes(q)) ||
      (inv.notes && inv.notes.toLowerCase().includes(q)) ||
      (inv.returnReason && inv.returnReason.toLowerCase().includes(q)) ||
      (branchObj?.name && branchObj.name.toLowerCase().includes(q)) ||
      (inv.items || []).some(
        (it) =>
          (it.productName && it.productName.toLowerCase().includes(q)) ||
          (it.barcode && it.barcode.toLowerCase().includes(q))
      )

    return (
      matchesMerchant &&
      matchesBranch &&
      matchesStatus &&
      matchesPayment &&
      matchesDayOfWeek &&
      matchesDateRange &&
      matchesProduct &&
      matchesMin &&
      matchesMax &&
      matchesSearch
    )
  })

  // Reset to page 1 whenever filters or page size change
  React.useEffect(() => {
    setCurrentPage(1)
  }, [
    selectedMerchantId,
    selectedBranchId,
    selectedStatus,
    selectedPaymentMethod,
    selectedDayOfWeek,
    selectedProductFilter,
    dateRange.from,
    dateRange.to,
    minAmount,
    maxAmount,
    searchQuery,
    pageSize,
  ])

  // KPI Calculations (Net revenue accounts for refundedTotal)
  const totalCount = filteredInvoices.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIdx = (safePage - 1) * pageSize
  const paginatedInvoices = filteredInvoices.slice(startIdx, startIdx + pageSize)
  const totalRefunded = filteredInvoices.reduce((sum, inv) => sum + Number(inv.refundedTotal || 0), 0)
  const totalRevenue = filteredInvoices.reduce(
    (sum, inv) => sum + Math.max(0, Number(inv.grandTotal || 0) - Number(inv.refundedTotal || 0)),
    0
  )
  const paidCount = filteredInvoices.filter((inv) => inv.status === 'PAID').length
  const returnedCount = filteredInvoices.filter(
    (inv) => inv.status === 'REFUNDED' || inv.status === 'PARTIALLY_RETURNED'
  ).length

  const getStatusBadge = (status: InvoiceStatus) => {
    switch (status) {
      case 'PAID':
        return (
          <Badge className='bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-[#3EEA85] border-emerald-300/60 gap-1 font-semibold text-xs'>
            <CheckCircle2 className='size-3 text-emerald-600 dark:text-[#3EEA85]' />{' '}
            {t('مدفوعة', 'Paid')}
          </Badge>
        )
      case 'PARTIALLY_RETURNED':
        return (
          <Badge className='bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/60 gap-1 font-semibold text-xs'>
            <RotateCcw className='size-3 text-amber-600 dark:text-amber-400' />{' '}
            {t('مرتجع جزئي', 'Partial Return')}
          </Badge>
        )
      case 'PENDING':
        return (
          <Badge className='bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 border-border gap-1 font-semibold text-xs'>
            <Clock className='size-3 text-neutral-500' /> {t('قيد الانتظار', 'Pending')}
          </Badge>
        )
      case 'REFUNDED':
        return (
          <Badge className='bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300/60 gap-1 font-semibold text-xs'>
            <ArrowLeftRight className='size-3 text-rose-600 dark:text-rose-400' />{' '}
            {t('مرتجع بالكامل', 'Full Return')}
          </Badge>
        )
      case 'CANCELLED':
        return (
          <Badge className='bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300/60 gap-1 font-semibold text-xs'>
            <XCircle className='size-3 text-rose-600' /> {t('ملغاة', 'Cancelled')}
          </Badge>
        )
    }
  }

  const getPaymentMethodBadge = (method: InvoicePaymentMethod) => {
    switch (method) {
      case 'CASH':
        return (
          <span className='inline-flex items-center gap-1 text-xs text-foreground font-medium'>
            <Coins className='size-3.5 text-amber-600' /> {t('نقداً', 'Cash')}
          </span>
        )
      case 'CARD':
        return (
          <span className='inline-flex items-center gap-1 text-xs text-foreground font-medium'>
            <CreditCard className='size-3.5 text-foreground' /> {t('بطاقة', 'Card')}
          </span>
        )
      case 'INSTAPAY':
        return (
          <span className='inline-flex items-center gap-1 text-xs text-foreground font-medium'>
            <Zap className='size-3.5 text-emerald-600 dark:text-[#3EEA85]' /> Instapay
          </span>
        )
      case 'QR_SCAN':
      case 'QR':
        return (
          <span className='inline-flex items-center gap-1 text-xs text-foreground font-medium'>
            <QrCode className='size-3.5 text-foreground' /> QR
          </span>
        )
      case 'SPLIT':
        return (
          <span className='inline-flex items-center gap-1 text-xs text-foreground font-medium'>
            <Split className='size-3.5 text-foreground' /> {t('مقسّم', 'Split')}
          </span>
        )
      default:
        return <span className='text-xs font-medium'>{method}</span>
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handleExportInvoices = (format: 'excel' | 'csv') => {
    if (filteredInvoices.length === 0) {
      toast.error(
        t('لا توجد فواتير في الفيو الحالي لتصديرها', 'No invoices in the current filtered view to export')
      )
      return
    }

    const headers = isAr
      ? [
          'رقم الفاتورة',
          'اليوم',
          'التاريخ',
          'الوقت',
          'اسم العميل',
          'رقم الهاتف',
          'الفرع',
          ...(isSuperAdmin ? ['المتجر'] : []),
          'طريقة الدفع',
          'الأصناف',
          'المجموع الفرعي',
          'الضريبة',
          'الخصم',
          'الإجمالي',
          'المسترد',
          'الصافي',
          'الحالة',
          'ملاحظات / مرجع',
        ]
      : [
          'Invoice #',
          'Day',
          'Date',
          'Time',
          'Customer Name',
          'Customer Phone',
          'Branch',
          ...(isSuperAdmin ? ['Merchant'] : []),
          'Payment Method',
          'Items',
          'Subtotal',
          'Tax',
          'Discount',
          'Grand Total',
          'Refunded',
          'Net Total',
          'Status',
          'Notes / Ref',
        ]

    const rows = filteredInvoices.map((inv) => {
      const d = new Date(inv.issuedAt)
      const dayName = d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'long' })
      const dateStr = d.toLocaleDateString('en-GB')
      const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      const branchName = branches.find((b) => b.id === inv.branchId)?.name || (isAr ? 'الفرع الرئيسي' : 'Main Branch')
      const merchantName = merchants.find((m) => m.id === inv.merchantId)?.name || '—'
      const itemsText = (inv.items || [])
        .map((it) => `${it.productName} x${it.quantity}`)
        .join(' | ')
      const refunded = Number(inv.refundedTotal || 0)
      const grand = Number(inv.grandTotal || 0)
      const net = Math.max(0, grand - refunded)

      return [
        inv.invoiceNumber,
        dayName,
        dateStr,
        timeStr,
        inv.customerName || (isAr ? 'عميل نقدي' : 'Walk-in'),
        inv.customerPhone || '',
        branchName,
        ...(isSuperAdmin ? [merchantName] : []),
        inv.paymentMethod,
        itemsText,
        Number(inv.subtotal || 0).toFixed(2),
        Number(inv.taxTotal || 0).toFixed(2),
        Number(inv.discountTotal || 0).toFixed(2),
        grand.toFixed(2),
        refunded.toFixed(2),
        net.toFixed(2),
        inv.status,
        inv.notes || '',
      ]
    })

    if (format === 'excel') {
      exportRowsToExcel('invoices', 'Invoices', headers, rows, isAr)
    } else {
      exportRowsToCsv('invoices', headers, rows)
    }

    toast.success(
      t(
        `تم تصدير ${filteredInvoices.length} فاتورة حسب الفيو الحالي بنجاح ✓`,
        `Exported ${filteredInvoices.length} invoices from current view ✓`
      )
    )
  }

  return (
    <>
      <Header fixed>
        <div className='flex items-center gap-2'>
          <h1 className='font-semibold text-sm'>
            {isSuperAdmin ? t('إدارة المنصة', 'Platform Super Admin') : t('إدارة المتجر', 'Store Management')}
          </h1>
          <Badge
            variant='outline'
            className='text-xs bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/20'
          >
            {t('الفواتير المصدرة', 'Issued Invoices')}
          </Badge>
        </div>
        <div className='ms-auto flex items-center gap-2'>
          <PosShortcutButton />
          <LanguageSwitch />
          <ThemeSwitch />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='space-y-6'>
        {/* Top Control Bar */}
        <div className='flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3'>
          <div>
            <h2 className='text-xl font-bold tracking-tight'>
              {t('الفواتير المصدرة والمرتجعات', 'Issued Invoices & Returns')}
            </h2>
            <p className='text-xs text-muted-foreground mt-0.5'>
              {t(
                'استعرض الفواتير المصدرة، تابع المرتجعات الكاملة والجزئية، وحدد سياسة المرتجع الخاصة بمتجرك.',
                'Browse issued invoices, track full & partial returns, and configure your store return policy.'
              )}
            </p>
          </div>
          <div className='flex items-center gap-2 shrink-0 flex-wrap'>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type='button' variant='outline' className='gap-2 cursor-pointer'>
                  <Download className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
                  <span>
                    {t(`تصدير (${filteredInvoices.length})`, `Export (${filteredInvoices.length})`)}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                <DropdownMenuItem
                  onClick={() => handleExportInvoices('excel')}
                  className='gap-2 cursor-pointer text-xs'
                >
                  <FileSpreadsheet className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
                  <span>{t('تصدير إكسل (Excel .xls)', 'Export Excel (.xls)')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleExportInvoices('csv')}
                  className='gap-2 cursor-pointer text-xs'
                >
                  <FileText className='size-4 text-muted-foreground' />
                  <span>{t('تصدير ملف CSV (.csv)', 'Export CSV (.csv)')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type='button'
              variant='outline'
              onClick={() => setIsPolicyOpen(true)}
              className='gap-2 cursor-pointer'
            >
              <ShieldCheck className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
              <span>
                {t(
                  `سياسة المرتجع (${returnPolicy.returnPolicyDays} يوم)`,
                  `Return Policy (${returnPolicy.returnPolicyDays}d)`
                )}
              </span>
            </Button>
            <Button asChild variant='outline' className='gap-2'>
              <Link to='/invoices/design'>
                {t('تصميم الفاتورة', 'Invoice Designer')}
                <ChevronRight className={`size-4 ${isAr ? 'rotate-180' : ''}`} />
              </Link>
            </Button>
            <Button
              onClick={openCreateDialog}
              className='gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold cursor-pointer'
            >
              <Plus className='size-4' />
              {t('إصدار فاتورة جديدة', 'Issue New Invoice')}
            </Button>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className='grid grid-cols-2 sm:grid-cols-4 gap-4'>
          <Card className='p-4 border-border/60 shadow-2xs'>
            <div className='flex items-center justify-between'>
              <span className='text-xs text-muted-foreground font-medium'>
                {t('إجمالي الفواتير', 'Total Invoices')}
              </span>
              <FileText className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
            </div>
            <div className='text-2xl font-bold font-mono mt-2'>{totalCount}</div>
          </Card>

          <Card className='p-4 border-border/60 shadow-2xs'>
            <div className='flex items-center justify-between'>
              <span className='text-xs text-muted-foreground font-medium'>
                {t('صافي الإيرادات', 'Net Revenue')}
              </span>
              <DollarSign className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
            </div>
            <div className='text-2xl font-bold font-mono mt-2' dir='ltr'>
              {totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })} EGP
            </div>
          </Card>

          <Card className='p-4 border-border/60 shadow-2xs'>
            <div className='flex items-center justify-between'>
              <span className='text-xs text-muted-foreground font-medium'>
                {t('الفواتير المدفوعة', 'Paid Invoices')}
              </span>
              <CheckCircle2 className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
            </div>
            <div className='text-2xl font-bold font-mono mt-2 text-emerald-600 dark:text-[#3EEA85]'>
              {paidCount}
            </div>
          </Card>

          <Card className='p-4 border-border/60 shadow-2xs'>
            <div className='flex items-center justify-between'>
              <span className='text-xs text-muted-foreground font-medium'>
                {t('المرتجعات (كامل / جزئي)', 'Returns (Full / Partial)')}
              </span>
              <RotateCcw className='size-4 text-amber-600 dark:text-amber-400' />
            </div>
            <div className='text-2xl font-bold font-mono mt-2 text-amber-600 dark:text-amber-400'>
              {returnedCount}
            </div>
            {totalRefunded > 0 && (
              <div className='text-[11px] font-mono text-muted-foreground mt-0.5' dir='ltr'>
                -{totalRefunded.toFixed(2)} EGP
              </div>
            )}
          </Card>
        </div>

        {/* Comprehensive Filter Controls Bar */}
        <Card className='p-4 border-border/60 shadow-2xs space-y-3' dir={dir}>
          {/* Primary Row: Search + Lime Date Range Picker (From -> To) + Payment + Status + More/Reset */}
          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center'>
            {/* Universal Search */}
            <div className='relative lg:col-span-4'>
              <Search className='absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground' />
              <Input
                placeholder={t(
                  'ابحث برقم الفاتورة، العميل، الهاتف، المنتج، الباركود أو المرجع...',
                  'Search invoice #, customer, phone, item, barcode or ref...'
                )}
                className='ps-9 h-9 text-xs'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Sleek Lime Calendar Date Range Picker (From -> To) */}
            <div className='lg:col-span-3'>
              <LimeDateRangePicker value={dateRange} onChange={setDateRange} />
            </div>

            {/* Payment Method Filter */}
            <div className='lg:col-span-2'>
              <Select
                value={selectedPaymentMethod}
                onValueChange={setSelectedPaymentMethod}
              >
                <SelectTrigger className='h-9 text-xs'>
                  <SelectValue placeholder={t('طريقة الدفع', 'Payment')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>{t('كل طرق الدفع', 'All Payments')}</SelectItem>
                  <SelectItem value='CASH'>{t('نقداً (Cash)', 'Cash')}</SelectItem>
                  <SelectItem value='CARD'>{t('بطاقة (Card)', 'Card')}</SelectItem>
                  <SelectItem value='INSTAPAY'>Instapay</SelectItem>
                  <SelectItem value='QR'>QR</SelectItem>
                  <SelectItem value='SPLIT'>{t('مقسّم (Split)', 'Split')}</SelectItem>
                  <SelectItem value='ONLINE'>{t('أونلاين', 'Online')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className='lg:col-span-2'>
              <Select
                value={selectedStatus}
                onValueChange={setSelectedStatus}
              >
                <SelectTrigger className='h-9 text-xs'>
                  <SelectValue placeholder={t('الحالة', 'Status')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>{t('كل الحالات', 'All Statuses')}</SelectItem>
                  <SelectItem value='PAID'>{t('مدفوعة', 'Paid')}</SelectItem>
                  <SelectItem value='PARTIALLY_RETURNED'>{t('مرتجع جزئي', 'Partial Return')}</SelectItem>
                  <SelectItem value='REFUNDED'>{t('مرتجع بالكامل', 'Full Return')}</SelectItem>
                  <SelectItem value='PENDING'>{t('قيد الانتظار', 'Pending')}</SelectItem>
                  <SelectItem value='CANCELLED'>{t('ملغاة', 'Cancelled')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* More Filters Toggle */}
            <div className='lg:col-span-1 flex items-center justify-end gap-1.5'>
              <Button
                type='button'
                variant={showMoreFilters ? 'default' : 'outline'}
                size='sm'
                onClick={() => setShowMoreFilters((v) => !v)}
                className='h-9 w-full px-2.5 gap-1.5 text-xs cursor-pointer'
                title={t('فلاتر إضافية (اليوم، الفرع، المنتج، المبلغ)', 'More Filters (Day, Branch, Item, Amount)')}
              >
                <SlidersHorizontal className='size-3.5' />
                <span className='lg:hidden xl:inline'>{t('فلاتر', 'More')}</span>
              </Button>
            </div>
          </div>

          {/* Expanded Secondary Row: Day of Week + Branch + Merchant + Product/Item + Amount Min/Max + Reset */}
          {showMoreFilters && (
            <div className='pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center'>
              {/* Day of Week Filter */}
              <div className='lg:col-span-2'>
                <Select value={selectedDayOfWeek} onValueChange={setSelectedDayOfWeek}>
                  <SelectTrigger className='h-9 text-xs'>
                    <SelectValue placeholder={t('اليوم', 'Day of Week')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='all'>{t('كل أيام الأسبوع', 'All Days')}</SelectItem>
                    <SelectItem value='6'>{t('السبت', 'Saturday')}</SelectItem>
                    <SelectItem value='0'>{t('الأحد', 'Sunday')}</SelectItem>
                    <SelectItem value='1'>{t('الإثنين', 'Monday')}</SelectItem>
                    <SelectItem value='2'>{t('الثلاثاء', 'Tuesday')}</SelectItem>
                    <SelectItem value='3'>{t('الأربعاء', 'Wednesday')}</SelectItem>
                    <SelectItem value='4'>{t('الخميس', 'Thursday')}</SelectItem>
                    <SelectItem value='5'>{t('الجمعة', 'Friday')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Branch Filter */}
              {availableBranches.length > 0 && !currentUser.branchId && (
                <div className='lg:col-span-2'>
                  <Select
                    value={selectedBranchId}
                    onValueChange={setSelectedBranchId}
                  >
                    <SelectTrigger className='h-9 text-xs'>
                      <SelectValue placeholder={t('الفرع', 'Branch')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>{t('كل الفروع', 'All Branches')}</SelectItem>
                      {availableBranches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Merchant Filter (Super Admin) */}
              {isSuperAdmin && (
                <div className='lg:col-span-2'>
                  <Select
                    value={selectedMerchantId}
                    onValueChange={setSelectedMerchantId}
                  >
                    <SelectTrigger className='h-9 text-xs'>
                      <SelectValue placeholder={t('المتجر', 'Merchant')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>{t('كل المتاجر', 'All Merchants')}</SelectItem>
                      {merchants.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Product / Item Filter */}
              <div className='lg:col-span-3'>
                <Select
                  value={selectedProductFilter}
                  onValueChange={setSelectedProductFilter}
                >
                  <SelectTrigger className='h-9 text-xs'>
                    <SelectValue placeholder={t('المنتج / الصنف', 'Product / Item')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='all'>{t('كل المنتجات والأصناف', 'All Products / Items')}</SelectItem>
                    {filterableProductOptions.map((itemName) => (
                      <SelectItem key={itemName} value={itemName}>
                        {itemName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Amount Range (Min -> Max) */}
              <div className='lg:col-span-3 grid grid-cols-2 gap-2'>
                <Input
                  type='number'
                  min='0'
                  step='any'
                  dir='ltr'
                  placeholder={t('أقل مبلغ', 'Min EGP')}
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  className='h-9 text-xs font-mono'
                />
                <Input
                  type='number'
                  min='0'
                  step='any'
                  dir='ltr'
                  placeholder={t('أعلى مبلغ', 'Max EGP')}
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  className='h-9 text-xs font-mono'
                />
              </div>
            </div>
          )}

          {/* Active Filters Summary Strip */}
          {activeFilterCount > 0 && (
            <div className='flex items-center justify-between gap-2 pt-1 text-xs'>
              <span className='text-muted-foreground'>
                {t(
                  `عرض ${filteredInvoices.length} فاتورة (${activeFilterCount} فلتر مفعّل)`,
                  `Showing ${filteredInvoices.length} invoices (${activeFilterCount} active filter${activeFilterCount > 1 ? 's' : ''})`
                )}
              </span>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={resetAllFilters}
                className='h-7 px-2.5 text-xs gap-1 text-muted-foreground hover:text-foreground cursor-pointer'
              >
                <X className='size-3.5' />
                {t('مسح كل الفلاتر', 'Reset All Filters')}
              </Button>
            </div>
          )}
        </Card>

        {/* Invoices Table */}
        <Card className='border-border/60 shadow-2xs overflow-hidden'>
          <Table>
            <TableHeader className='bg-muted/40'>
              <TableRow>
                <TableHead className='font-semibold'>{t('رقم الفاتورة', 'Invoice #')}</TableHead>
                <TableHead className='font-semibold'>{t('اليوم والتاريخ', 'Day & Date')}</TableHead>
                <TableHead className='font-semibold'>{t('العميل', 'Customer')}</TableHead>
                <TableHead className='font-semibold'>{t('الفرع', 'Branch')}</TableHead>
                {isSuperAdmin && <TableHead className='font-semibold'>{t('المتجر', 'Merchant')}</TableHead>}
                <TableHead className='font-semibold'>{t('الدفع', 'Payment')}</TableHead>
                <TableHead className='font-semibold'>{t('الإجمالي / المسترد', 'Total / Refunded')}</TableHead>
                <TableHead className='font-semibold text-center'>{t('الحالة', 'Status')}</TableHead>
                <TableHead className='font-semibold text-end'>{t('إجراءات', 'Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingData && !hasLoadedOnce && invoices.length === 0 ? (
                <TableLoadingRows cols={isSuperAdmin ? 9 : 8} rows={6} />
              ) : filteredInvoices.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={isSuperAdmin ? 9 : 8}
                    className='h-36 text-center text-muted-foreground'
                  >
                    <div className='flex flex-col items-center justify-center gap-2'>
                      <FileText className='size-8 text-muted-foreground/40' />
                      <p className='text-sm font-medium'>
                        {t('لا توجد فواتير مصدرة مطابقة', 'No issued invoices found')}
                      </p>
                      <p className='text-xs'>
                        {t(
                          'جرّب تعديل الفلاتر أو اضغط على "إصدار فاتورة جديدة".',
                          'Try adjusting your filters or click "Issue New Invoice".'
                        )}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedInvoices.map((inv) => {
                  const merchant = merchants.find((m) => m.id === inv.merchantId)
                  const branchObj = branches.find((b) => b.id === inv.branchId)
                  const refunded = Number(inv.refundedTotal || 0)
                  const canReturn = inv.status === 'PAID' || inv.status === 'PARTIALLY_RETURNED'
                  const issuedDate = new Date(inv.issuedAt)
                  const dayName = issuedDate.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
                    weekday: 'long',
                  })
                  const formattedDate = issuedDate.toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })
                  const formattedTime = issuedDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })

                  return (
                    <TableRow key={inv.id} className='hover:bg-muted/30 transition-colors'>
                      <TableCell>
                        <div
                          onClick={() => setViewingInvoice(inv)}
                          className='font-bold font-mono text-sm text-foreground hover:underline cursor-pointer flex items-center gap-1.5'
                        >
                          <FileText className='size-3.5 text-muted-foreground' />
                          {inv.invoiceNumber}
                        </div>
                        {inv.items && inv.items.length > 0 && (
                          <div className='text-[10px] text-muted-foreground mt-0.5 truncate max-w-[180px]'>
                            {inv.items.length} {t('صنف', 'item(s)')} · {inv.items[0].productName}
                          </div>
                        )}
                      </TableCell>

                      <TableCell>
                        <div className='font-bold text-xs text-foreground leading-tight'>
                          {dayName}
                        </div>
                        <div className='text-[11px] text-muted-foreground font-mono mt-0.5'>
                          {formattedDate} · {formattedTime}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className='font-semibold text-xs text-foreground'>
                          {inv.customerName || t('عميل نقدي', 'Walk-in Customer')}
                        </div>
                        {inv.customerPhone && (
                          <div className='text-[10px] text-muted-foreground font-mono'>
                            {inv.customerPhone}
                          </div>
                        )}
                      </TableCell>

                      <TableCell>
                        <Badge variant='outline' className='text-[10px] font-normal gap-1 text-muted-foreground'>
                          <Store className='size-3' />
                          {branchObj?.name || t('الفرع الرئيسي', 'Main Branch')}
                        </Badge>
                      </TableCell>

                      {isSuperAdmin && (
                        <TableCell>
                          <div className='text-xs font-medium text-foreground'>
                            {merchant?.name || '—'}
                          </div>
                        </TableCell>
                      )}

                      <TableCell>{getPaymentMethodBadge(inv.paymentMethod)}</TableCell>

                      <TableCell>
                        <div className='font-bold font-mono text-sm text-foreground' dir='ltr'>
                          {inv.grandTotal.toFixed(2)} EGP
                        </div>
                        {refunded > 0 && (
                          <div className='text-[10px] text-amber-600 dark:text-amber-400 font-mono font-bold' dir='ltr'>
                            {t('مسترد:', 'Refunded:')} -{refunded.toFixed(2)} EGP
                          </div>
                        )}
                      </TableCell>

                      <TableCell className='text-center'>{getStatusBadge(inv.status)}</TableCell>

                      <TableCell className='text-end'>
                        <div className='flex items-center justify-end gap-1'>
                          {canReturn && (
                            <Button
                              variant='outline'
                              size='sm'
                              className='h-8 text-xs gap-1 cursor-pointer'
                              onClick={() => setReturningInvoice(inv)}
                              title={t('عمل مرتجع كامل أو جزئي', 'Full or partial return')}
                            >
                              <RotateCcw className='size-3.5' />
                              <span>{t('مرتجع', 'Return')}</span>
                            </Button>
                          )}
                          <Button
                            variant='outline'
                            size='sm'
                            className='h-8 text-xs gap-1.5 cursor-pointer'
                            onClick={() => setViewingInvoice(inv)}
                          >
                            <Eye className='size-3.5' />
                            {t('عرض', 'View')}
                          </Button>
                          <Button
                            variant='ghost'
                            size='icon'
                            className='size-8 text-destructive hover:bg-destructive/10 cursor-pointer'
                            onClick={() => setDeletingInvoice(inv)}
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

          {/* Pagination Footer */}
          {totalCount > 0 && (
            <div
              dir={dir}
              className='flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/60 bg-muted/20 text-xs'
            >
              <div className='text-muted-foreground font-medium'>
                {t(
                  `عرض ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} من ${totalCount} فاتورة`,
                  `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} of ${totalCount} invoices`
                )}
              </div>

              <div className='flex items-center gap-3 flex-wrap justify-center'>
                <div className='flex items-center gap-1.5'>
                  <span className='text-muted-foreground text-[11px]'>
                    {t('عدد الصفوف:', 'Rows:')}
                  </span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(v) => setPageSize(Number(v))}
                  >
                    <SelectTrigger className='h-8 w-[68px] text-xs'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='10'>10</SelectItem>
                      <SelectItem value='20'>20</SelectItem>
                      <SelectItem value='50'>50</SelectItem>
                      <SelectItem value='100'>100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className='flex items-center gap-1'>
                  <Button
                    type='button'
                    variant='outline'
                    size='icon'
                    className='size-8 cursor-pointer'
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage(1)}
                    title={t('الصفحة الأولى', 'First page')}
                  >
                    <ChevronsLeft className={`size-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </Button>
                  <Button
                    type='button'
                    variant='outline'
                    size='icon'
                    className='size-8 cursor-pointer'
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    title={t('السابق', 'Previous')}
                  >
                    <ChevronLeft className={`size-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </Button>

                  <span className='px-2.5 font-mono font-bold text-foreground whitespace-nowrap'>
                    {t(`صفحة ${safePage} من ${totalPages}`, `Page ${safePage} / ${totalPages}`)}
                  </span>

                  <Button
                    type='button'
                    variant='outline'
                    size='icon'
                    className='size-8 cursor-pointer'
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    title={t('التالي', 'Next')}
                  >
                    <ChevronRight className={`size-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </Button>
                  <Button
                    type='button'
                    variant='outline'
                    size='icon'
                    className='size-8 cursor-pointer'
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    title={t('الصفحة الأخيرة', 'Last page')}
                  >
                    <ChevronsRight className={`size-3.5 ${isAr ? 'rotate-180' : ''}`} />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      </Main>

      {/* Issue New Invoice Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className='sm:max-w-2xl max-h-[90vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>Issue New Tax Invoice</DialogTitle>
            <DialogDescription>
              Create and issue a customer invoice linked to your products and fees.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleIssueInvoice} className='space-y-4 text-xs'>
            {/* Merchant Scope if Super Admin */}
            {isSuperAdmin && (
              <div className='space-y-1'>
                <Label>Merchant</Label>
                <Select
                  value={targetMerchantId}
                  onValueChange={(val) => setTargetMerchantId(val)}
                >
                  <SelectTrigger className='h-9'>
                    <SelectValue placeholder='Select merchant' />
                  </SelectTrigger>
                  <SelectContent>
                    {merchants.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Branch */}
            {availableBranches.length > 0 && (
              <div className='space-y-1'>
                <Label>Branch</Label>
                <Select
                  value={targetBranchId}
                  onValueChange={setTargetBranchId}
                >
                  <SelectTrigger className='h-9'>
                    <SelectValue placeholder='Select branch' />
                  </SelectTrigger>
                  <SelectContent>
                    {availableBranches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name} ({b.address || 'Main'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Customer Information */}
            <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 border p-3 rounded-lg bg-muted/20'>
              <div>
                <Label>Customer Name</Label>
                <Input
                  className='h-8.5 text-xs mt-1'
                  placeholder='Walk-in Customer'
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div>
                <Label>Customer Phone</Label>
                <Input
                  className='h-8.5 text-xs mt-1'
                  placeholder='01xxxxxxxxx'
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
              <div>
                <Label>Tax ID (Optional)</Label>
                <Input
                  className='h-8.5 text-xs mt-1 font-mono'
                  placeholder='Customer Tax #'
                  value={customerTaxNo}
                  onChange={(e) => setCustomerTaxNo(e.target.value)}
                />
              </div>
            </div>

            {/* Products Selector */}
            <div className='border p-3 rounded-lg space-y-2.5'>
              <div className='flex items-center justify-between font-semibold'>
                <span>Invoice Items</span>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-7 text-xs gap-1'
                  onClick={() => {
                    if (availableProducts.length > 0) {
                      setSelectedProductIds([
                        ...selectedProductIds,
                        { productId: availableProducts[0].id, qty: 1 },
                      ])
                    }
                  }}
                >
                  <Plus className='size-3' /> Add Product
                </Button>
              </div>

              {selectedProductIds.length === 0 ? (
                <div className='text-center py-4 text-muted-foreground'>
                  No items added. Click "Add Product" above.
                </div>
              ) : (
                <div className='space-y-2'>
                  {selectedProductIds.map((item, idx) => {
                    const prod = availableProducts.find((p) => p.id === item.productId)
                    return (
                      <div
                        key={idx}
                        className='flex items-center gap-2 bg-muted/40 p-2 rounded-md border'
                      >
                        <div className='flex-1 min-w-0'>
                          <Select
                            value={item.productId}
                            onValueChange={(val) => {
                              const updated = [...selectedProductIds]
                              updated[idx].productId = val
                              setSelectedProductIds(updated)
                            }}
                          >
                            <SelectTrigger className='h-8 text-xs'>
                              <SelectValue placeholder='Select Product' />
                            </SelectTrigger>
                            <SelectContent>
                              {availableProducts.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name} — {p.price.toFixed(2)} EGP
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className='w-20'>
                          <Input
                            type='number'
                            min='1'
                            className='h-8 text-xs font-mono'
                            value={item.qty}
                            onChange={(e) => {
                              const updated = [...selectedProductIds]
                              updated[idx].qty = Math.max(1, parseInt(e.target.value) || 1)
                              setSelectedProductIds(updated)
                            }}
                          />
                        </div>
                        <div className='w-24 text-right font-mono font-bold text-xs'>
                          {((prod?.price || 0) * item.qty).toFixed(2)} EGP
                        </div>
                        <Button
                          type='button'
                          variant='ghost'
                          size='icon'
                          className='size-8 text-destructive'
                          onClick={() => {
                            setSelectedProductIds(
                              selectedProductIds.filter((_, i) => i !== idx)
                            )
                          }}
                        >
                          <Trash2 className='size-3.5' />
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Applicable Fees Selector */}
            {availableFees.length > 0 && (
              <div className='border p-3 rounded-lg space-y-2'>
                <Label className='font-semibold'>Applied Fees & Taxes</Label>
                <div className='grid grid-cols-2 gap-2'>
                  {availableFees.map((f) => {
                    const isChecked = selectedFeeIds.includes(f.id)
                    return (
                      <label
                        key={f.id}
                        className={`flex items-center gap-2 p-2 rounded border cursor-pointer text-xs ${
                          isChecked ? 'bg-emerald-50 border-emerald-300' : 'bg-background'
                        }`}
                      >
                        <input
                          type='checkbox'
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedFeeIds([...selectedFeeIds, f.id])
                            } else {
                              setSelectedFeeIds(selectedFeeIds.filter((id) => id !== f.id))
                            }
                          }}
                          className='size-3.5 rounded text-emerald-600'
                        />
                        <span className='font-medium'>{f.name}</span>
                        <span className='text-[10px] text-muted-foreground ml-auto font-mono'>
                          {f.type === 'PERCENTAGE' ? `${f.value}%` : `${f.value} EGP`}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Payment & Status */}
            <div className='grid grid-cols-2 gap-3'>
              <div>
                <Label>Payment Method</Label>
                <Select
                  value={paymentMethod}
                  onValueChange={(val) => setPaymentMethod(val as InvoicePaymentMethod)}
                >
                  <SelectTrigger className='h-9 mt-1'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='CASH'>Cash</SelectItem>
                    <SelectItem value='CARD'>Credit / Debit Card</SelectItem>
                    <SelectItem value='QR_SCAN'>Customer QR Scan</SelectItem>
                    <SelectItem value='ONLINE'>Online Gateway</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Invoice Status</Label>
                <Select
                  value={invoiceStatus}
                  onValueChange={(val) => setInvoiceStatus(val as InvoiceStatus)}
                >
                  <SelectTrigger className='h-9 mt-1'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='PAID'>Paid</SelectItem>
                    <SelectItem value='PENDING'>Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Summary Box */}
            <div className='bg-muted/50 p-3 rounded-lg flex flex-col items-end space-y-1 font-mono text-xs'>
              <div className='flex justify-between w-56 text-muted-foreground'>
                <span>Subtotal:</span>
                <span>{formSubtotal.toFixed(2)} EGP</span>
              </div>
              <div className='flex justify-between w-56 text-muted-foreground'>
                <span>Fees & Taxes:</span>
                <span>+{formFeesTotal.toFixed(2)} EGP</span>
              </div>
              <div className='flex justify-between w-56 pt-1 border-t font-bold text-sm text-foreground'>
                <span>Grand Total:</span>
                <span>{formGrandTotal.toFixed(2)} EGP</span>
              </div>
            </div>

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setIsCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type='submit' disabled={isSubmitting}>
                {isSubmitting ? 'Issuing...' : 'Issue Invoice'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invoice Details Side Sheet (slides from right with system theme) */}
      <InvoiceDetailsSideSheet
        invoice={viewingInvoice}
        isOpen={!!viewingInvoice}
        onClose={() => setViewingInvoice(null)}
        template={invoiceTemplate}
        onPrint={handlePrint}
        onReturn={(inv) => setReturningInvoice(inv)}
      />

      {/* Delete Invoice Dialog */}
      <Dialog open={!!deletingInvoice} onOpenChange={(open) => !open && setDeletingInvoice(null)}>
        <DialogContent className='max-w-md' dir={dir}>
          <DialogHeader className='text-start'>
            <DialogTitle className='text-destructive'>
              {t('حذف الفاتورة؟', 'Delete Invoice?')}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              {t('هل أنت متأكد من حذف الفاتورة', 'Are you sure you want to delete invoice')}{' '}
              <strong>{deletingInvoice?.invoiceNumber}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2'>
            <Button variant='outline' size='sm' onClick={() => setDeletingInvoice(null)}>
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button variant='destructive' size='sm' onClick={handleDeleteConfirm}>
              {t('حذف', 'Delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merchant Return Policy Settings Dialog */}
      <Dialog open={isPolicyOpen} onOpenChange={(open) => !isSavingPolicy && setIsPolicyOpen(open)}>
        <DialogContent className='sm:max-w-md rounded-2xl' dir={dir}>
          <DialogHeader className='text-start'>
            <DialogTitle className='flex items-center gap-2 text-base font-bold'>
              <div className='size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0'>
                <ShieldCheck className='size-4' />
              </div>
              <span>{t('سياسة المرتجعات للمتجر', 'Store Return Policy')}</span>
            </DialogTitle>
            <DialogDescription className='text-xs'>
              {t(
                'حدد المدة المسموح فيها بإرجاع الفواتير من الـ POS ومن قسم الفواتير المصدرة، وما إذا كان المرتجع الجزئي مسموحاً.',
                'Configure the allowed return window (in days) and whether partial item returns are permitted in POS and Invoices.'
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveReturnPolicy} className='space-y-4 text-xs mt-1'>
            <div className='space-y-2'>
              <Label className='text-xs font-bold'>
                {t('المدة المسموحة للمرتجع (بالأيام)', 'Allowed Return Window (Days)')}
              </Label>
              <Input
                type='number'
                min={0}
                max={365}
                dir='ltr'
                value={policyDaysInput}
                onChange={(e) => setPolicyDaysInput(e.target.value)}
                className='h-10 font-mono text-sm rounded-xl'
              />
              <div className='flex items-center gap-1.5 flex-wrap'>
                {[0, 3, 7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type='button'
                    onClick={() => setPolicyDaysInput(String(d))}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                      Number(policyDaysInput) === d
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background hover:bg-muted border-border text-muted-foreground'
                    }`}
                  >
                    {d === 0
                      ? t('بدون مرتجع (0)', 'No Returns (0)')
                      : t(`${d} يوم`, `${d} days`)}
                  </button>
                ))}
              </div>
            </div>

            <div className='flex items-center justify-between rounded-xl border border-border/80 bg-muted/30 px-3.5 py-3'>
              <div>
                <p className='text-xs font-bold text-foreground'>
                  {t('السماح بالمرتجع الجزئي', 'Allow Partial Returns')}
                </p>
                <p className='text-[11px] text-muted-foreground'>
                  {t(
                    'إمكانية إرجاع صنف أو كمية محددة من الفاتورة بدلاً من الفاتورة بالكامل.',
                    'Allow returning specific items or quantities instead of the whole invoice.'
                  )}
                </p>
              </div>
              <Switch checked={policyAllowPartial} onCheckedChange={setPolicyAllowPartial} />
            </div>

            <div className='rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-3'>
              <div className='flex items-center justify-between gap-2'>
                <div>
                  <p className='text-xs font-bold text-foreground'>
                    {t('حماية المرتجع برقم سري لمدير الفرع (POS)', 'Require Branch Manager PIN in POS')}
                  </p>
                  <p className='text-[11px] text-muted-foreground'>
                    {t(
                      'يُطلب الرقم السري عند فتح شاشة المرتجعات في نقطة البيع.',
                      'Cashiers must get Branch Manager PIN approval to open POS returns.'
                    )}
                  </p>
                </div>
                <Switch checked={policyRequirePin} onCheckedChange={setPolicyRequirePin} />
              </div>

              {policyRequirePin && (
                <div className='space-y-1.5 pt-2 border-t border-border/60'>
                  <Label className='text-xs font-bold'>
                    {t('الرقم السري لمدير الفرع (4 إلى 6 أرقام)', 'Branch Manager PIN (4–6 digits)')}
                  </Label>
                  <Input
                    type='password'
                    inputMode='numeric'
                    maxLength={6}
                    dir='ltr'
                    value={policyManagerPinInput}
                    onChange={(e) => setPolicyManagerPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder='0000'
                    className='h-9 font-mono text-sm tracking-widest rounded-xl bg-background'
                  />
                </div>
              )}
            </div>

            <div className='space-y-1.5'>
              <Label className='text-xs font-bold'>
                {t('شروط وملاحظات سياسة المرتجع', 'Return Policy Notes / Terms')}
              </Label>
              <Textarea
                rows={3}
                value={policyNotesInput}
                onChange={(e) => setPolicyNotesInput(e.target.value)}
                placeholder={t(
                  'مثال: يجب إحضار الفاتورة الأصلية وأن يكون المنتج في حالته الأصلية غير مفتوح.',
                  'e.g. Original receipt required and items must be unopened in original condition.'
                )}
                className='rounded-xl text-xs'
              />
            </div>

            <DialogFooter className='gap-2 pt-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={isSavingPolicy}
                onClick={() => setIsPolicyOpen(false)}
              >
                {t('إلغاء', 'Cancel')}
              </Button>
              <Button
                type='submit'
                size='sm'
                disabled={isSavingPolicy}
                className='gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 font-bold cursor-pointer'
              >
                {isSavingPolicy && <BrandLoader className='size-4' />}
                <span>{t('حفظ السياسة', 'Save Policy')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Process Full / Partial Return Modal directly from Issued Invoices */}
      <PosReturnModal
        isOpen={!!returningInvoice}
        onClose={() => setReturningInvoice(null)}
        merchantId={returningInvoice?.merchantId || policyMerchantId}
        branchId={returningInvoice?.branchId || null}
        initialInvoice={returningInvoice}
        requireManagerPin={false}
        onReturnComplete={() => {
          fetchInvoices()
          fetchFromBackend().catch(() => {})
        }}
      />
    </>
  )
}
