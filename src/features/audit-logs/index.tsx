import * as React from 'react'
import {
  Search,
  User,
  Download,
  FileSpreadsheet,
  FileText,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { TableLoadingRows } from '@/components/global-loading-bar'
import { LimeDateRangePicker, type DateRangeValue } from '@/features/invoices/components/lime-date-range-picker'
import { useSaaSStore } from '@/lib/saas-store'
import { useLang } from '@/lib/i18n'
import { exportRowsToCsv, exportRowsToExcel } from '@/lib/export-utils'
import { toast } from 'sonner'

export function AuditLogsView() {
  const { isAr, dir, t } = useLang()
  const { isLoadingData, hasLoadedOnce, auditLogs, currentUser } = useSaaSStore()
  const [searchTerm, setSearchTerm] = React.useState('')
  const [selectedEntity, setSelectedEntity] = React.useState<string>('all')
  const [dateRange, setDateRange] = React.useState<DateRangeValue>({ from: null, to: null })
  const [currentPage, setCurrentPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)

  // Dynamically collect all entity types in the logs + standard ones
  const entityOptions = React.useMemo(() => {
    const base = new Set(['Product', 'Merchant', 'Branch', 'Category', 'Invoice', 'Client', 'Excel', 'User'])
    for (const log of auditLogs || []) {
      if (log.entityType) base.add(log.entityType)
    }
    return Array.from(base).sort((a, b) => a.localeCompare(b))
  }, [auditLogs])

  const filteredLogs = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return (auditLogs || []).filter((log) => {
      const matchesEntity = selectedEntity === 'all' || log.entityType === selectedEntity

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
        const logTs = new Date(log.createdAt).getTime()
        matchesDateRange = logTs >= startTs && logTs <= endTs
      }

      const detailsStr = JSON.stringify(log.newValues || log.oldValues || {}).toLowerCase()
      const matchesSearch =
        !q ||
        log.actionType.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        detailsStr.includes(q)

      return matchesEntity && matchesDateRange && matchesSearch
    })
  }, [auditLogs, searchTerm, selectedEntity, dateRange])

  // Reset to page 1 when filters or page size change
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedEntity, dateRange.from, dateRange.to, pageSize])

  // Access restricted to Super Admin only (Section 14)
  if (currentUser.role !== 'SUPER_ADMIN') {
    return (
      <div className='flex min-h-[50vh] flex-col items-center justify-center p-6 text-center'>
        <h2 className='text-lg font-bold text-destructive'>Access Restricted</h2>
        <p className='text-xs text-muted-foreground mt-1'>
          Section 14: Only Platform Super Admin can view system Audit Logs.
        </p>
      </div>
    )
  }

  const totalCount = filteredLogs.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIdx = (safePage - 1) * pageSize
  const paginatedLogs = filteredLogs.slice(startIdx, startIdx + pageSize)

  const hasFilters = Boolean(searchTerm.trim() || selectedEntity !== 'all' || dateRange.from || dateRange.to)

  const handleExportLogs = (format: 'excel' | 'csv') => {
    if (filteredLogs.length === 0) {
      toast.error(t('لا توجد سجلات لتصديرها في العرض الحالي', 'No audit logs in the current view to export'))
      return
    }

    const headers = isAr
      ? ['اليوم', 'التاريخ', 'الوقت', 'المستخدم', 'نوع العملية', 'الكيان', 'معرّف السجل', 'القيم القديمة', 'القيم الجديدة']
      : ['Day', 'Date', 'Time', 'Actor Email', 'Action Type', 'Entity Type', 'Record ID', 'Old Values', 'New Values']

    const rows = filteredLogs.map((log) => {
      const d = new Date(log.createdAt)
      const dayName = d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'long' })
      const dateStr = d.toLocaleDateString('en-GB')
      const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      const oldStr =
        log.oldValues && typeof log.oldValues === 'object'
          ? JSON.stringify(log.oldValues)
          : String(log.oldValues || '')
      const newStr =
        log.newValues && typeof log.newValues === 'object'
          ? JSON.stringify(log.newValues)
          : String(log.newValues || '')

      return [
        dayName,
        dateStr,
        timeStr,
        log.actorEmail,
        log.actionType,
        log.entityType,
        log.entityId,
        oldStr,
        newStr,
      ]
    })

    if (format === 'excel') {
      exportRowsToExcel('audit-logs', 'Audit Logs', headers, rows, isAr)
    } else {
      exportRowsToCsv('audit-logs', headers, rows)
    }

    toast.success(
      t(
        `تم تصدير ${filteredLogs.length} سجل بنجاح ✓`,
        `Exported ${filteredLogs.length} audit log records ✓`
      )
    )
  }

  return (
    <>
      <Header fixed>
        <div className='flex items-center gap-2'>
          <h1 className='font-semibold text-sm'>{t('حوكمة المنصة', 'Platform Governance')}</h1>
          <Badge variant='default' className='text-xs'>
            {t('سجل العمليات', 'Audit Trail')}
          </Badge>
        </div>
        <div className='ms-auto flex items-center gap-2'>
          <LanguageSwitch />
          <ThemeSwitch />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='flex flex-1 flex-col gap-5 p-4 md:p-6' dir={dir}>
        <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div>
            <div className='flex items-center gap-2'>
              <h2 className='text-2xl font-bold tracking-tight'>
                {t('سجل العمليات (Audit Logs)', 'System Audit Logs')}
              </h2>
              <Badge variant='outline' className='text-xs font-mono'>
                {filteredLogs.length} / {auditLogs.length}
              </Badge>
            </div>
            <p className='text-xs text-muted-foreground mt-0.5'>
              {t(
                'سجل غير قابل للتعديل لجميع العمليات الإدارية وتعديلات الأسعار والحالات وتجديد الـ QR.',
                'Immutable log of administrative actions, pricing alterations, status changes, and QR regenerations.'
              )}
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline' size='sm' className='h-9 gap-2 cursor-pointer self-start sm:self-auto'>
                <Download className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
                <span>
                  {t(`تصدير (${filteredLogs.length})`, `Export (${filteredLogs.length})`)}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem onClick={() => handleExportLogs('excel')} className='gap-2 cursor-pointer text-xs'>
                <FileSpreadsheet className='size-4 text-emerald-600 dark:text-[#3EEA85]' />
                <span>{t('تصدير إكسل (Excel .xls)', 'Export Excel (.xls)')}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExportLogs('csv')} className='gap-2 cursor-pointer text-xs'>
                <FileText className='size-4 text-muted-foreground' />
                <span>{t('تصدير ملف CSV (.csv)', 'Export CSV (.csv)')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Filter bar */}
        <Card className='p-3.5 bg-card space-y-2.5'>
          <div className='grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center'>
            <div className='relative sm:col-span-5'>
              <Search className='absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground' />
              <Input
                placeholder={t(
                  'ابحث بنوع العملية، إيميل المستخدم، معرّف السجل أو التفاصيل...',
                  'Search action type, actor email, record ID, or details...'
                )}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className='ps-9 h-9 text-xs'
              />
            </div>

            <div className='sm:col-span-4'>
              <LimeDateRangePicker value={dateRange} onChange={setDateRange} />
            </div>

            <div className='sm:col-span-3'>
              <Select value={selectedEntity} onValueChange={setSelectedEntity}>
                <SelectTrigger className='h-9 text-xs'>
                  <SelectValue placeholder={t('كل الكيانات', 'All Entities')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>{t('كل الكيانات', 'All Entities')}</SelectItem>
                  {entityOptions.map((ent) => (
                    <SelectItem key={ent} value={ent}>
                      {ent}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasFilters && (
            <div className='flex items-center justify-between text-xs pt-1'>
              <span className='text-muted-foreground'>
                {t(`النتائج المطابقة: ${filteredLogs.length}`, `Matching records: ${filteredLogs.length}`)}
              </span>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='h-7 px-2 text-xs gap-1 cursor-pointer'
                onClick={() => {
                  setSearchTerm('')
                  setSelectedEntity('all')
                  setDateRange({ from: null, to: null })
                }}
              >
                <X className='size-3.5' />
                {t('مسح الفلاتر', 'Clear Filters')}
              </Button>
            </div>
          )}
        </Card>

        {/* Logs Table + Pagination */}
        <Card className='overflow-hidden'>
          <div className='overflow-x-auto'>
            <table className='w-full text-start text-xs'>
              <thead className='border-b bg-muted/50 font-bold text-muted-foreground uppercase text-[10px] tracking-wider'>
                <tr>
                  <th className='p-3 text-start'>{t('اليوم والتاريخ', 'Day & Timestamp')}</th>
                  <th className='p-3 text-start'>{t('المستخدم', 'Actor User')}</th>
                  <th className='p-3 text-start'>{t('نوع العملية', 'Action Type')}</th>
                  <th className='p-3 text-start'>{t('الكيان', 'Entity Type')}</th>
                  <th className='p-3 text-start'>{t('معرّف السجل', 'Record ID')}</th>
                  <th className='p-3 text-start'>{t('تفاصيل التغيير', 'Change Details')}</th>
                </tr>
              </thead>
              <tbody className='divide-y'>
                {isLoadingData && !hasLoadedOnce && auditLogs.length === 0 ? (
                  <TableLoadingRows cols={6} rows={6} />
                ) : paginatedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className='p-8 text-center text-muted-foreground'>
                      {t('لا توجد سجلات مطابقة لمعايير البحث.', 'No audit log records match the search criteria.')}
                    </td>
                  </tr>
                ) : (
                  paginatedLogs.map((log) => {
                    const d = new Date(log.createdAt)
                    const dayName = d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'long' })
                    return (
                      <tr key={log.id} className='hover:bg-muted/30 transition-colors'>
                        <td className='p-3 whitespace-nowrap'>
                          <div className='font-bold text-xs text-foreground'>{dayName}</div>
                          <div className='text-muted-foreground font-mono text-[10px] mt-0.5'>
                            {d.toLocaleDateString('en-GB')} ·{' '}
                            {d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </td>
                        <td className='p-3'>
                          <div className='font-semibold text-foreground flex items-center gap-1.5'>
                            <User className='size-3 text-muted-foreground shrink-0' />
                            <span className='truncate max-w-[180px]'>{log.actorEmail}</span>
                          </div>
                        </td>
                        <td className='p-3'>
                          <Badge
                            variant={
                              log.actionType.includes('DELETE') || log.actionType.includes('SUSPEND')
                                ? 'destructive'
                                : log.actionType.includes('PRICE') || log.actionType.includes('QR')
                                ? 'secondary'
                                : 'outline'
                            }
                            className='font-mono text-[10px]'
                          >
                            {log.actionType}
                          </Badge>
                        </td>
                        <td className='p-3 font-semibold text-foreground'>{log.entityType}</td>
                        <td className='p-3 font-mono text-[11px] text-muted-foreground'>
                          <span className='truncate block max-w-[150px]' title={log.entityId}>
                            {log.entityId}
                          </span>
                        </td>
                        <td className='p-3'>
                          <div
                            className='max-w-md truncate font-mono text-[11px] bg-muted/60 p-1.5 rounded'
                            title={JSON.stringify(log.newValues || log.oldValues || {})}
                          >
                            {JSON.stringify(log.newValues || log.oldValues || {})}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {totalCount > 0 && (
            <div className='flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/60 bg-muted/20 text-xs'>
              <div className='text-muted-foreground font-medium'>
                {t(
                  `عرض ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} من ${totalCount} سجل`,
                  `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} of ${totalCount} events`
                )}
              </div>

              <div className='flex items-center gap-3 flex-wrap justify-center'>
                <div className='flex items-center gap-1.5'>
                  <span className='text-muted-foreground text-[11px]'>
                    {t('عدد الصفوف:', 'Rows:')}
                  </span>
                  <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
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
    </>
  )
}
