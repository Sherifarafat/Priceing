import * as React from 'react'
import {
  Plus,
  Users,
  Shield,
  KeyRound,
  Check,
  CreditCard,
  Copy,
  LogIn,
  Store,
  Layers,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  Search,
  ChevronRight,
  Mail,
  User as UserIcon,
  ShieldCheck,
} from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { LanguageSwitch } from '@/components/language-switch'
import { TableLoadingRows } from '@/components/global-loading-bar'
import { useSaaSStore } from '@/lib/saas-store'
import { api } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth-store'
import { useLang } from '@/lib/i18n'
import { User, UserRole, StaffPermissionKey } from '@/types/saas'

interface StaffPermItem {
  key: StaffPermissionKey
  label: string
  desc: string
  category: 'POS & Invoicing' | 'Products Hub' | 'Excel Operations' | 'Store Management'
}

const ALL_STAFF_PERMISSIONS: StaffPermItem[] = [
  // POS & Invoicing
  {
    key: 'invoices.issue',
    label: 'Issue Invoices / POS',
    desc: 'Access checkout, barcode scanning, and issue sales invoices',
    category: 'POS & Invoicing',
  },
  {
    key: 'invoices.view',
    label: 'View Invoices List',
    desc: 'Browse transaction history and print previous receipts',
    category: 'POS & Invoicing',
  },
  {
    key: 'invoices.design',
    label: 'Invoice Template Designer',
    desc: 'Customize receipt styles, thermal paper size, and logos',
    category: 'POS & Invoicing',
  },

  // Products
  {
    key: 'products.view',
    label: 'View Products Catalog',
    desc: 'Look up retail prices, barcodes, and stock availability',
    category: 'Products Hub',
  },
  {
    key: 'products.create',
    label: 'Add New Products',
    desc: 'Register new products, barcodes, and pricing',
    category: 'Products Hub',
  },
  {
    key: 'products.edit',
    label: 'Edit Products & Prices',
    desc: 'Modify product information, images, and prices',
    category: 'Products Hub',
  },
  {
    key: 'products.delete',
    label: 'Delete Products',
    desc: 'Remove products permanently from the catalog',
    category: 'Products Hub',
  },
  {
    key: 'categories.manage',
    label: 'Manage Categories',
    desc: 'Create and organize product categories',
    category: 'Products Hub',
  },

  // Excel
  {
    key: 'excel.import',
    label: 'Excel Bulk Import',
    desc: 'Import product spreadsheets in bulk',
    category: 'Excel Operations',
  },
  {
    key: 'excel.bulk_edit',
    label: 'Excel Bulk Edit',
    desc: 'Batch update prices and items via spreadsheets',
    category: 'Excel Operations',
  },
  {
    key: 'excel.bulk_delete',
    label: 'Excel Bulk Delete',
    desc: 'Batch delete items using uploaded sheets',
    category: 'Excel Operations',
  },

  // Store Management
  {
    key: 'dashboard.view',
    label: 'View Store Dashboard',
    desc: 'Access store-level analytics and sales figures',
    category: 'Store Management',
  },
  {
    key: 'branches.view',
    label: 'View Branches',
    desc: 'See merchant branch locations and QR tokens',
    category: 'Store Management',
  },
  {
    key: 'branches.manage',
    label: 'Manage Branches',
    desc: 'Add branches and regenerate branch QR codes',
    category: 'Store Management',
  },
  {
    key: 'fees.manage',
    label: 'Manage Fees & Taxes',
    desc: 'Configure VAT and store-specific service fees',
    category: 'Store Management',
  },
  {
    key: 'staff.manage',
    label: 'Manage Cashiers & Staff',
    desc: 'Create team members and manage their permissions',
    category: 'Store Management',
  },
  {
    key: 'reports.view',
    label: 'View Financial Reports',
    desc: 'Access audit logs and store financial performance',
    category: 'Store Management',
  },
]

const EMPTY_PERMISSIONS: Record<StaffPermissionKey, boolean> = {
  'dashboard.view': false,
  'branches.view': false,
  'branches.manage': false,
  'products.view': false,
  'products.create': false,
  'products.edit': false,
  'products.delete': false,
  'categories.manage': false,
  'excel.import': false,
  'excel.bulk_edit': false,
  'excel.bulk_delete': false,
  'invoices.view': false,
  'invoices.issue': false,
  'invoices.design': false,
  'fees.manage': false,
  'staff.manage': false,
  'reports.view': false,
}

const CATEGORIES_LIST = [
  'POS & Invoicing',
  'Products Hub',
  'Excel Operations',
  'Store Management',
] as const

export function StaffManagementView() {
  const { isAr, dir, t } = useLang()
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const {
    isLoadingData,
    hasLoadedOnce,
    currentUser,
    merchants,
    branches,
    users,
    createStaffUser,
    updateStaffPermissions,
    resetUserPassword,
    switchUser,
  } = useSaaSStore()

  const merchantId = currentUser.merchantId || merchants[0]?.id || ''
  const merchant = merchants.find((m) => m.id === merchantId)
  const storeBranches = branches.filter((b) => b.merchantId === merchantId)

  // Users belonging to this merchant
  const merchantUsers = React.useMemo(() => {
    return users.filter((u) => {
      if (currentUser.role === 'SUPER_ADMIN' && !currentUser.merchantId) return true
      return u.merchantId === merchantId
    })
  }, [users, currentUser.role, currentUser.merchantId, merchantId])

  // Search & Filter
  const [searchQuery, setSearchQuery] = React.useState('')
  const [roleFilter, setRoleFilter] = React.useState<string>('all')

  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return merchantUsers.filter((u) => {
      const matchesRole = roleFilter === 'all' || u.role === roleFilter
      if (!matchesRole) return false
      if (!q) return true
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.pin || '').toLowerCase().includes(q)
      )
    })
  }, [merchantUsers, searchQuery, roleFilter])

  // Right Side Sheet selected user (tracked by id + email so live updates & UUID sync always match)
  const [selectedRef, setSelectedRef] = React.useState<{ id: string; email: string } | null>(null)
  const selectedMember = React.useMemo(() => {
    if (!selectedRef) return null
    return (
      merchantUsers.find((u) => u.id === selectedRef.id) ||
      merchantUsers.find((u) => u.email.toLowerCase() === selectedRef.email.toLowerCase()) ||
      null
    )
  }, [selectedRef, merchantUsers])

  // Modals
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [createdUserSuccess, setCreatedUserSuccess] = React.useState<User | null>(null)
  const [passwordResetTarget, setPasswordResetTarget] = React.useState<User | null>(null)
  const [passwordResetSuccess, setPasswordResetSuccess] = React.useState(false)

  // Create Form Fields (No permissions here — new users always start with 0 permissions)
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('123456')
  const [pin, setPin] = React.useState('1234')
  const [role, setRole] = React.useState<UserRole>('CASHIER')
  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all')
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const generateRandomPin = () => {
    const random = Math.floor(1000 + Math.random() * 9000).toString()
    setPin(random)
    toast.info(isAr ? `تم توليد PIN جديد: ${random}` : `Generated new PIN: ${random}`)
  }

  const openCreate = () => {
    setName('')
    setEmail('')
    setUsername('')
    setPassword('123456')
    setPin(Math.floor(1000 + Math.random() * 9000).toString())
    setSelectedBranchId(storeBranches[0]?.id || 'all')
    setRole('CASHIER')
    setShowPassword(false)
    setError(null)
    setIsCreateOpen(true)
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError(isAr ? 'يرجى إدخال اسم الكاشير أو الموظف.' : 'Staff Full Name is required.')
      return
    }

    const cleanSlug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 10)

    const finalUsername =
      username.trim() ||
      cleanSlug ||
      `cashier_${Date.now().toString().slice(-4)}`

    const finalEmail =
      email.trim() ||
      `${finalUsername}@store.local`

    const finalBranchId = selectedBranchId === 'all' ? null : selectedBranchId

    // New user starts with ZERO permissions until explicitly granted from the Side View
    const created = createStaffUser({
      name: name.trim(),
      email: finalEmail,
      username: finalUsername,
      password: password.trim() || '123456',
      pin: pin.trim() || '1234',
      role,
      branchId: finalBranchId,
      merchantId: merchantId || merchant?.id || merchants[0]?.id || null,
      permissions: { ...EMPTY_PERMISSIONS },
    } as any)

    setIsCreateOpen(false)
    setCreatedUserSuccess(created)
    toast.success(
      isAr
        ? `تم إنشاء حساب "${created.name}" بنجاح (بدون صلاحيات حتى تعدلها من السايد فيو)`
        : `Account "${created.name}" created (0 permissions until enabled in side view)`
    )
  }

  const handleTogglePerm = (user: User, key: StaffPermissionKey) => {
    const base = { ...EMPTY_PERMISSIONS, ...(user.permissions || {}) }
    const updated = { ...base, [key]: !base[key] }
    updateStaffPermissions(user.id, updated)
    toast.success(isAr ? 'تم تحديث الصلاحيات وحفظها' : 'Permissions updated')
  }

  const handleSetAllPerms = (user: User, value: boolean) => {
    const updated = { ...EMPTY_PERMISSIONS }
    ALL_STAFF_PERMISSIONS.forEach((p) => {
      updated[p.key] = value
    })
    updateStaffPermissions(user.id, updated)
    toast.success(
      value
        ? t('تم تفعيل جميع الصلاحيات', 'All permissions enabled')
        : t('تم تعطيل جميع الصلاحيات', 'All permissions cleared')
    )
  }

  const handlePasswordReset = (user: User) => {
    resetUserPassword(user.id)
    setPasswordResetTarget(user)
    setPasswordResetSuccess(true)
  }

  const handleLoginAsUser = async (targetUser: User) => {
    try {
      localStorage.removeItem('saas_auth_token')
      const res = await api.auth.switchDemoUser(targetUser.id)
      if (res?.token) {
        localStorage.setItem('saas_auth_token', res.token)
      }
    } catch {}
    switchUser(targetUser.id)
    auth.setUser({
      accountNo: targetUser.id,
      email: targetUser.email,
      role: [targetUser.role],
      exp: Date.now() + 24 * 60 * 60 * 1000,
    })
    auth.setAccessToken(`auth-token-${targetUser.id}`)
    toast.success(`Switched account to ${targetUser.name} (${targetUser.role})`)

    if (targetUser.role === 'CASHIER') {
      navigate({ to: '/pos' })
    } else {
      navigate({ to: '/dashboard' })
    }
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(isAr ? `تم نسخ ${label} إلى الحافظة!` : `${label} copied to clipboard!`)
  }

  const countActivePermissions = (user: User) =>
    ALL_STAFF_PERMISSIONS.reduce((acc, p) => acc + (user.permissions?.[p.key] ? 1 : 0), 0)

  return (
    <>
      <Header fixed>
        <div className='flex items-center gap-2'>
          <h1 className='font-semibold text-sm'>{t('فريق العمل والكاشير', 'Team & Cashiers')}</h1>
          <Badge variant='outline' className='text-xs'>
            {merchant?.name || 'Store'}
          </Badge>
        </div>
        <div className='ms-auto flex items-center gap-2'>
          <LanguageSwitch />
          <ThemeSwitch />
          <ProfileDropdown />
        </div>
      </Header>

      <Main className='flex flex-1 flex-col gap-5 p-4 md:p-6' dir={dir}>
        {/* Title Bar */}
        <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div>
            <div className='flex items-center gap-2'>
              <h2 className='text-2xl font-bold tracking-tight'>
                {t('إدارة الكاشير وفريق العمل', 'Cashiers & Staff Management')}
              </h2>
              <Badge variant='outline' className='text-xs font-mono font-bold bg-muted/50'>
                {merchantUsers.length}
              </Badge>
            </div>
            <p className='text-xs text-muted-foreground mt-0.5'>
              {t(
                'اضغط على أي مستخدم في الجدول لعرض تفاصيله وتعديل صلاحياته من القائمة الجانبية.',
                'Click any user row to view details and configure their permissions in the side panel.'
              )}
            </p>
          </div>

          <Button
            size='sm'
            onClick={openCreate}
            className='bg-white text-black hover:bg-neutral-100 border border-neutral-200 dark:border-transparent dark:hover:bg-neutral-200 font-semibold rounded-lg h-9 px-4 gap-1.5 shadow-xs cursor-pointer shrink-0'
          >
            <Plus className='size-4' />
            {t('إضافة كاشير أو موظف', 'Add Cashier or Staff')}
          </Button>
        </div>

        {/* Search & Role Filter */}
        <div className='flex flex-col sm:flex-row items-center gap-3'>
          <div className='relative w-full sm:w-80'>
            <Search className='size-3.5 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
            <Input
              placeholder={t('ابحث بالاسم، اسم المستخدم، الإيميل أو الـ PIN...', 'Search by name, username, email or PIN...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className='ps-8 h-9 text-xs rounded-lg bg-card border-border/80'
            />
          </div>

          <div className='flex items-center gap-2 w-full sm:w-auto sm:ms-auto'>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className='h-9 w-full sm:w-44 text-xs bg-card'>
                <SelectValue placeholder={t('كل الأدوار', 'All Roles')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>{t('كل الأدوار', 'All Roles')}</SelectItem>
                <SelectItem value='CASHIER'>{t('كاشير (POS)', 'Cashier (POS)')}</SelectItem>
                <SelectItem value='MERCHANT_STAFF'>{t('موظف متجر', 'Store Staff')}</SelectItem>
                <SelectItem value='MERCHANT_MANAGER'>{t('مدير المتجر', 'Store Manager')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Staff & Cashiers Table */}
        <Card className='border-border/80 shadow-xs overflow-hidden bg-white dark:bg-card rounded-xl'>
          <div className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow className='border-b border-border/70 bg-slate-50/80 dark:bg-muted/40 hover:bg-slate-50/80 dark:hover:bg-muted/40'>
                  <TableHead className='ps-5 py-3.5 text-xs font-semibold text-foreground'>
                    {t('المستخدم', 'User')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground'>
                    {t('الدور', 'Role')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground'>
                    {t('الفرع', 'Branch')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground text-center'>
                    {t('الرمز السري (PIN)', 'POS PIN')}
                  </TableHead>
                  <TableHead className='py-3.5 text-xs font-semibold text-foreground text-center'>
                    {t('الصلاحيات', 'Permissions')}
                  </TableHead>
                  <TableHead className='pe-5 py-3.5 text-xs font-semibold text-foreground text-end'>
                    {t('الحالة', 'Status')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingData && !hasLoadedOnce && users.length === 0 ? (
                  <TableLoadingRows cols={6} rows={5} />
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='h-40 text-center text-muted-foreground text-xs'>
                      <Users className='size-8 mx-auto mb-2 opacity-25' />
                      <p className='font-semibold'>
                        {t('لا يوجد موظفين مطابقين', 'No team members found')}
                      </p>
                      <p className='text-[11px] mt-0.5'>
                        {t(
                          'اضغط على «إضافة كاشير أو موظف» لإنشاء أول حساب.',
                          'Click "Add Cashier or Staff" above to create an account.'
                        )}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((member) => {
                    const assignedBranch = branches.find((b) => b.id === member.branchId)
                    const isManager = member.role === 'MERCHANT_MANAGER' || member.role === 'SUPER_ADMIN'
                    const isCashier = member.role === 'CASHIER'
                    const activePerms = countActivePermissions(member)
                    const isSelected = selectedMember?.id === member.id

                    return (
                      <TableRow
                        key={member.id}
                        onClick={() => setSelectedRef({ id: member.id, email: member.email })}
                        className={`cursor-pointer border-b border-border/40 transition-colors ${
                          isSelected
                            ? 'bg-muted/70 dark:bg-neutral-800/70'
                            : 'bg-white dark:bg-card hover:bg-slate-50/70 dark:hover:bg-neutral-800/40'
                        }`}
                      >
                        {/* User */}
                        <TableCell className='ps-5 py-3.5'>
                          <div className='flex items-center gap-3'>
                            <div
                              className={`flex size-9 items-center justify-center rounded-xl font-bold text-xs shrink-0 border ${
                                isCashier
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/20'
                                  : isManager
                                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-black border-neutral-800 dark:border-neutral-200'
                                  : 'bg-muted text-foreground border-border'
                              }`}
                            >
                              {isCashier ? (
                                <CreditCard className='size-4' />
                              ) : isManager ? (
                                <Shield className='size-4' />
                              ) : (
                                <Users className='size-4' />
                              )}
                            </div>
                            <div className='min-w-0'>
                              <div className='font-semibold text-xs text-foreground truncate'>
                                {member.name}
                              </div>
                              <div className='text-[11px] text-muted-foreground truncate'>
                                {member.username ? `@${member.username} · ` : ''}
                                {member.email}
                              </div>
                            </div>
                          </div>
                        </TableCell>

                        {/* Role */}
                        <TableCell className='py-3.5'>
                          {isManager ? (
                            <Badge className='bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold text-[10px]'>
                              {t('مدير المتجر', 'Store Manager')}
                            </Badge>
                          ) : isCashier ? (
                            <Badge
                              variant='outline'
                              className='bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/25 font-semibold text-[10px]'
                            >
                              {t('كاشير (POS)', 'Cashier (POS)')}
                            </Badge>
                          ) : (
                            <Badge variant='secondary' className='font-semibold text-[10px]'>
                              {t('موظف متجر', 'Store Staff')}
                            </Badge>
                          )}
                        </TableCell>

                        {/* Branch */}
                        <TableCell className='py-3.5 text-xs'>
                          <Badge variant='outline' className='text-[11px] font-normal gap-1 text-muted-foreground'>
                            <Store className='size-3' />
                            {assignedBranch ? assignedBranch.name : t('جميع الفروع', 'All Branches')}
                          </Badge>
                        </TableCell>

                        {/* PIN */}
                        <TableCell className='py-3.5 text-center'>
                          <code className='rounded-md bg-muted px-2 py-1 font-mono text-xs font-bold text-foreground'>
                            {member.pin || '1234'}
                          </code>
                        </TableCell>

                        {/* Permissions Count */}
                        <TableCell className='py-3.5 text-center'>
                          {isManager ? (
                            <Badge variant='outline' className='text-[10px] font-semibold'>
                              {t('صلاحيات كاملة', 'Full Access')}
                            </Badge>
                          ) : (
                            <Badge
                              variant='outline'
                              className={`text-[10px] font-mono font-bold ${
                                activePerms === 0
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/25'
                              }`}
                            >
                              {activePerms} / {ALL_STAFF_PERMISSIONS.length}
                            </Badge>
                          )}
                        </TableCell>

                        {/* Status + Chevron */}
                        <TableCell className='pe-5 py-3.5 text-end'>
                          <div className='inline-flex items-center gap-2'>
                            <Badge
                              variant='outline'
                              className={
                                member.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200/50 text-[10px]'
                                  : 'bg-muted text-muted-foreground text-[10px]'
                              }
                            >
                              {member.status || 'Active'}
                            </Badge>
                            <ChevronRight className='size-4 text-muted-foreground/70 rtl:rotate-180' />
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

      {/* Right Side View (User Details & Permissions) */}
      <Sheet
        open={!!selectedMember}
        onOpenChange={(open) => {
          if (!open) setSelectedRef(null)
        }}
      >
        <SheetContent
          side='right'
          className='w-full sm:max-w-lg p-0 flex flex-col gap-0 overflow-hidden'
          dir={dir}
        >
          {selectedMember && (() => {
            const isManager =
              selectedMember.role === 'MERCHANT_MANAGER' || selectedMember.role === 'SUPER_ADMIN'
            const isCashier = selectedMember.role === 'CASHIER'
            const assignedBranch = branches.find((b) => b.id === selectedMember.branchId)
            const activePermsCount = countActivePermissions(selectedMember)

            return (
              <>
                {/* Sheet Header */}
                <SheetHeader className='p-5 pb-4 border-b border-border/70 text-start space-y-3'>
                  <div className='flex items-start gap-3 pe-8'>
                    <div
                      className={`flex size-11 items-center justify-center rounded-xl font-bold shrink-0 border ${
                        isCashier
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/20'
                          : isManager
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-black border-neutral-800'
                          : 'bg-muted text-foreground border-border'
                      }`}
                    >
                      {isCashier ? (
                        <CreditCard className='size-5' />
                      ) : isManager ? (
                        <Shield className='size-5' />
                      ) : (
                        <Users className='size-5' />
                      )}
                    </div>
                    <div className='min-w-0 flex-1'>
                      <SheetTitle className='text-base font-bold truncate'>
                        {selectedMember.name}
                      </SheetTitle>
                      <SheetDescription className='text-xs mt-0.5 flex flex-wrap items-center gap-1.5'>
                        {isManager ? (
                          <Badge className='bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-[10px]'>
                            {t('مدير المتجر', 'Store Manager')}
                          </Badge>
                        ) : isCashier ? (
                          <Badge
                            variant='outline'
                            className='bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/25 text-[10px]'
                          >
                            {t('كاشير (POS)', 'Cashier (POS)')}
                          </Badge>
                        ) : (
                          <Badge variant='secondary' className='text-[10px]'>
                            {t('موظف متجر', 'Store Staff')}
                          </Badge>
                        )}
                        <Badge variant='outline' className='text-[10px] gap-1 font-normal'>
                          <Store className='size-2.5' />
                          {assignedBranch ? assignedBranch.name : t('جميع الفروع', 'All Branches')}
                        </Badge>
                      </SheetDescription>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className='flex flex-wrap items-center gap-2 pt-1'>
                    <Button
                      size='sm'
                      variant='outline'
                      className='h-8 text-xs gap-1.5 rounded-lg cursor-pointer'
                      onClick={() => handleLoginAsUser(selectedMember)}
                    >
                      <LogIn className='size-3.5' />
                      {t('دخول بهذا الحساب', 'Log in as user')}
                    </Button>
                    {!isManager && (
                      <Button
                        size='sm'
                        variant='outline'
                        className='h-8 text-xs gap-1.5 rounded-lg cursor-pointer'
                        onClick={() => handlePasswordReset(selectedMember)}
                      >
                        <KeyRound className='size-3.5' />
                        {t('إعادة ضبط كلمة المرور', 'Reset Password')}
                      </Button>
                    )}
                  </div>
                </SheetHeader>

                {/* Scrollable Body */}
                <div className='flex-1 overflow-y-auto p-5 space-y-5'>
                  {/* Account Info */}
                  <div className='rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-2.5 text-xs'>
                    <div className='flex items-center justify-between gap-2'>
                      <span className='text-muted-foreground flex items-center gap-1.5'>
                        <Mail className='size-3.5' />
                        {t('البريد الإلكتروني', 'Email')}
                      </span>
                      <span className='font-medium text-foreground truncate'>{selectedMember.email}</span>
                    </div>

                    <div className='flex items-center justify-between gap-2'>
                      <span className='text-muted-foreground flex items-center gap-1.5'>
                        <UserIcon className='size-3.5' />
                        {t('اسم المستخدم', 'Username')}
                      </span>
                      <div className='flex items-center gap-1'>
                        <code className='rounded bg-background border border-border/60 px-2 py-0.5 font-mono text-[11px] font-semibold'>
                          {selectedMember.username || selectedMember.email.split('@')[0]}
                        </code>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='size-6'
                          onClick={() =>
                            copyToClipboard(
                              selectedMember.username || selectedMember.email.split('@')[0],
                              t('اسم المستخدم', 'Username')
                            )
                          }
                        >
                          <Copy className='size-3' />
                        </Button>
                      </div>
                    </div>

                    <div className='flex items-center justify-between gap-2'>
                      <span className='text-muted-foreground flex items-center gap-1.5'>
                        <KeyRound className='size-3.5' />
                        {t('الرمز السري لنقطة البيع (PIN)', 'POS PIN')}
                      </span>
                      <div className='flex items-center gap-1'>
                        <code className='rounded bg-background border border-border/60 px-2 py-0.5 font-mono text-[11px] font-bold tracking-widest'>
                          {selectedMember.pin || '1234'}
                        </code>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='size-6'
                          onClick={() =>
                            copyToClipboard(selectedMember.pin || '1234', t('الرمز السري PIN', 'POS PIN'))
                          }
                        >
                          <Copy className='size-3' />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Permissions Section */}
                  <div className='space-y-3'>
                    <div className='flex items-center justify-between gap-2'>
                      <div className='flex items-center gap-2'>
                        <ShieldCheck className='size-4 text-foreground' />
                        <h3 className='text-sm font-bold text-foreground'>
                          {t('الصلاحيات', 'Permissions')}
                        </h3>
                        {!isManager && (
                          <Badge
                            variant='outline'
                            className={`text-[10px] font-mono font-bold ${
                              activePermsCount === 0
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                : 'bg-emerald-500/10 text-emerald-600 dark:text-[#3EEA85] border-emerald-500/25'
                            }`}
                          >
                            {activePermsCount} / {ALL_STAFF_PERMISSIONS.length}
                          </Badge>
                        )}
                      </div>

                      {!isManager && (
                        <div className='flex items-center gap-2 text-[11px]'>
                          <button
                            type='button'
                            onClick={() => handleSetAllPerms(selectedMember, true)}
                            className='font-semibold text-foreground hover:underline cursor-pointer'
                          >
                            {t('تفعيل الكل', 'Enable All')}
                          </button>
                          <span className='text-muted-foreground'>•</span>
                          <button
                            type='button'
                            onClick={() => handleSetAllPerms(selectedMember, false)}
                            className='text-muted-foreground hover:text-foreground hover:underline cursor-pointer'
                          >
                            {t('إلغاء الكل', 'Clear All')}
                          </button>
                        </div>
                      )}
                    </div>

                    {isManager ? (
                      <div className='rounded-xl border border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground'>
                        {t(
                          'حساب مدير المتجر يمتلك جميع الصلاحيات تلقائياً على مستوى المتجر بالكامل.',
                          'Store Manager accounts automatically have full access to all store permissions.'
                        )}
                      </div>
                    ) : (
                      <div className='space-y-3'>
                        {activePermsCount === 0 && (
                          <div className='rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300'>
                            {t(
                              'هذا المستخدم ليس لديه أي صلاحيات حالياً. فعّل الصلاحيات المطلوبة من القائمة بالأسفل.',
                              'This user currently has no permissions. Toggle the permissions you want to grant below.'
                            )}
                          </div>
                        )}

                        {CATEGORIES_LIST.map((cat) => {
                          const catPerms = ALL_STAFF_PERMISSIONS.filter((p) => p.category === cat)
                          return (
                            <div
                              key={cat}
                              className='rounded-xl border border-border/70 bg-card p-3 space-y-2'
                            >
                              <h4 className='font-semibold text-[11px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
                                <Layers className='size-3' />
                                {cat}
                              </h4>
                              <div className='divide-y divide-border/50'>
                                {catPerms.map(({ key, label, desc }) => {
                                  const granted = selectedMember.permissions?.[key] ?? false
                                  return (
                                    <div
                                      key={key}
                                      className='flex items-center justify-between gap-3 py-2 first:pt-1 last:pb-0'
                                    >
                                      <div className='min-w-0'>
                                        <p className='font-medium text-xs text-foreground leading-tight'>
                                          {label}
                                        </p>
                                        <p className='text-[10px] text-muted-foreground mt-0.5'>
                                          {desc}
                                        </p>
                                      </div>
                                      <Switch
                                        checked={granted}
                                        onCheckedChange={() =>
                                          handleTogglePerm(selectedMember, key)
                                        }
                                      />
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )
          })()}
        </SheetContent>
      </Sheet>

      {/* Add Cashier / Staff Dialog (All fields except Permissions — starts with 0 permissions) */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className='sm:max-w-lg' dir={dir}>
          <DialogHeader className='text-start'>
            <DialogTitle>
              {t('إضافة كاشير أو موظف جديد', 'Add New Cashier / Staff')}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              {t(
                'أدخل بيانات الحساب. سيُنشأ الحساب بدون صلاحيات ويمكنك تعديلها لاحقاً من السايد فيو.',
                'Enter account details. The user starts with no permissions until you enable them in the side view.'
              )}
            </DialogDescription>
          </DialogHeader>

          <div className='max-h-[70vh] w-[calc(100%+0.75rem)] overflow-y-auto py-1 pe-3'>
            <form id='staff-create-form' onSubmit={handleCreate} className='space-y-4 px-0.5 text-xs'>
              {error && (
                <div className='rounded-md bg-destructive/15 p-2.5 text-xs text-destructive font-medium'>
                  {error}
                </div>
              )}

              {/* Account Role */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('الدور الوظيفي', 'Role')}
                </Label>
                <div className='col-span-4'>
                  <Select
                    value={role}
                    onValueChange={(val) => setRole(val as UserRole)}
                  >
                    <SelectTrigger className='w-full h-9 text-xs'>
                      <SelectValue placeholder={t('اختر الدور', 'Select role')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='CASHIER'>
                        {t('كاشير (نقطة البيع - POS)', 'Cashier (POS Terminal)')}
                      </SelectItem>
                      <SelectItem value='MERCHANT_STAFF'>
                        {t('موظف إدارة / متجر', 'Store Staff')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Full Name */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('الاسم بالكامل *', 'Full Name *')}
                </Label>
                <Input
                  required
                  placeholder={
                    role === 'CASHIER'
                      ? (isAr ? 'مثال: محمد أحمد' : 'e.g. Mohamed Ahmed')
                      : (isAr ? 'مثال: كريم عادل' : 'e.g. Kareem Adel')
                  }
                  className='col-span-4 h-9 text-xs'
                  autoComplete='off'
                  value={name}
                  onChange={(e) => {
                    const val = e.target.value
                    setName(val)
                    if (!username || username.startsWith('cashier_') || username.startsWith('user_')) {
                      const slug = val
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]/g, '_')
                        .slice(0, 12)
                      if (slug) setUsername(slug)
                    }
                  }}
                />
              </div>

              {/* Assigned Branch */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('الفرع', 'Branch')}
                </Label>
                <div className='col-span-4'>
                  <Select
                    value={selectedBranchId}
                    onValueChange={(val) => setSelectedBranchId(val)}
                  >
                    <SelectTrigger className='w-full h-9 text-xs'>
                      <SelectValue placeholder={t('اختر الفرع', 'Select branch')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>{t('جميع الفروع', 'All Branches')}</SelectItem>
                      {storeBranches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* POS PIN */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('الرقم السري (PIN)', 'POS PIN')}
                </Label>
                <div className='col-span-4 flex items-center gap-2'>
                  <Input
                    type='text'
                    inputMode='numeric'
                    maxLength={6}
                    placeholder='1234'
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    className='h-9 text-xs font-mono tracking-widest'
                  />
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={generateRandomPin}
                    className='h-9 px-2.5 shrink-0 gap-1 text-xs cursor-pointer'
                    title={t('توليد رقم عشوائي', 'Generate Random PIN')}
                  >
                    <RefreshCw className='size-3.5' />
                    {t('توليد', 'New')}
                  </Button>
                </div>
              </div>

              {/* Username */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('اسم المستخدم', 'Username')}
                </Label>
                <Input
                  placeholder='e.g. mohamed_pos'
                  className='col-span-4 h-9 text-xs font-mono'
                  autoComplete='off'
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>

              {/* Email */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('البريد الإلكتروني', 'Email')}
                </Label>
                <Input
                  type='email'
                  placeholder='optional@store.com'
                  className='col-span-4 h-9 text-xs'
                  autoComplete='off'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {/* Password */}
              <div className='grid grid-cols-6 items-center gap-x-4 gap-y-1'>
                <Label className='col-span-2 text-end text-xs'>
                  {t('كلمة المرور', 'Password')}
                </Label>
                <div className='col-span-4 relative'>
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className='h-9 pe-9 text-xs font-mono'
                  />
                  <button
                    type='button'
                    onClick={() => setShowPassword(!showPassword)}
                    className='absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer'
                    title={showPassword ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}
                  >
                    {showPassword ? <EyeOff className='size-3.5' /> : <Eye className='size-3.5' />}
                  </button>
                </div>
              </div>
            </form>
          </div>

          <DialogFooter className='gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => setIsCreateOpen(false)}
            >
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button type='submit' form='staff-create-form' size='sm'>
              {t('حفظ', 'Save changes')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success Dialog with Login Credentials */}
      <Dialog
        open={!!createdUserSuccess}
        onOpenChange={(open) => !open && setCreatedUserSuccess(null)}
      >
        <DialogContent className='max-w-md rounded-2xl p-6 border border-border/70 bg-background' dir={dir}>
          <DialogHeader className='text-start'>
            <div className='size-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-1'>
              <CheckCircle2 className='size-5' />
            </div>
            <DialogTitle className='text-base font-bold text-foreground'>
              {t('تم إنشاء الحساب بنجاح!', 'Account Created Successfully!')}
            </DialogTitle>
            <DialogDescription className='text-xs text-muted-foreground'>
              {t(
                'تم إنشاء الحساب بدون صلاحيات مبدئياً. يمكنك فتح السايد فيو الآن لتحديد صلاحياته.',
                'Account created with 0 permissions by default. Open the side view to assign permissions.'
              )}
            </DialogDescription>
          </DialogHeader>

          {createdUserSuccess && (
            <div className='my-2 space-y-3 text-xs'>
              <div className='p-3.5 rounded-xl border border-border/80 bg-muted/20 space-y-2.5'>
                <div className='flex items-center justify-between'>
                  <span className='text-muted-foreground'>{t('الاسم:', 'Name:')}</span>
                  <strong className='text-foreground'>{createdUserSuccess.name}</strong>
                </div>
                <div className='flex items-center justify-between'>
                  <span className='text-muted-foreground'>{t('الرمز السري (PIN):', 'POS PIN:')}</span>
                  <div className='flex items-center gap-1'>
                    <code className='rounded bg-background border px-2 py-0.5 font-mono font-bold tracking-widest'>
                      {createdUserSuccess.pin || '1234'}
                    </code>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='size-6'
                      onClick={() =>
                        copyToClipboard(createdUserSuccess.pin || '1234', t('الرمز السري PIN', 'POS PIN'))
                      }
                    >
                      <Copy className='size-3' />
                    </Button>
                  </div>
                </div>
                <div className='flex items-center justify-between'>
                  <span className='text-muted-foreground'>{t('اسم المستخدم:', 'Username:')}</span>
                  <div className='flex items-center gap-1'>
                    <code className='rounded bg-background border px-2 py-0.5 font-mono font-semibold'>
                      {createdUserSuccess.username || createdUserSuccess.email.split('@')[0]}
                    </code>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='size-6'
                      onClick={() =>
                        copyToClipboard(
                          createdUserSuccess.username || createdUserSuccess.email.split('@')[0],
                          t('اسم المستخدم', 'Username')
                        )
                      }
                    >
                      <Copy className='size-3' />
                    </Button>
                  </div>
                </div>
                <div className='flex items-center justify-between'>
                  <span className='text-muted-foreground'>{t('كلمة المرور:', 'Password:')}</span>
                  <div className='flex items-center gap-1'>
                    <code className='rounded bg-background border px-2 py-0.5 font-mono font-semibold'>
                      {createdUserSuccess.password || '123456'}
                    </code>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='size-6'
                      onClick={() =>
                        copyToClipboard(createdUserSuccess.password || '123456', t('كلمة المرور', 'Password'))
                      }
                    >
                      <Copy className='size-3' />
                    </Button>
                  </div>
                </div>
              </div>

              <div className='flex flex-col gap-2 pt-1'>
                <Button
                  size='sm'
                  className='w-full h-9 gap-2 cursor-pointer'
                  onClick={() => {
                    const target = createdUserSuccess
                    setCreatedUserSuccess(null)
                    setSelectedRef({ id: target.id, email: target.email })
                  }}
                >
                  <Shield className='size-4' />
                  {t('فتح السايد فيو لتعديل الصلاحيات', 'Open Side View to Set Permissions')}
                </Button>
                <Button
                  size='sm'
                  variant='outline'
                  className='w-full h-9'
                  onClick={() => setCreatedUserSuccess(null)}
                >
                  {t('إغلاق', 'Close')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Password Reset Confirmation Dialog */}
      <Dialog
        open={passwordResetSuccess}
        onOpenChange={(open) => {
          if (!open) {
            setPasswordResetSuccess(false)
            setPasswordResetTarget(null)
          }
        }}
      >
        <DialogContent className='max-w-sm rounded-2xl p-6' dir={dir}>
          <DialogHeader className='text-start'>
            <DialogTitle className='flex items-center gap-2 text-base'>
              <Check className='size-4 text-emerald-500' />
              {t('تم إعادة ضبط كلمة المرور', 'Password Reset Issued')}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              {t('تم تعيين كلمة المرور الافتراضية للحساب', 'The password for')}{' '}
              <strong>{passwordResetTarget?.email}</strong>{' '}
              {t('إلى', 'has been reset to')}{' '}
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono font-bold text-foreground'>
                123456
              </code>
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              size='sm'
              onClick={() => {
                setPasswordResetSuccess(false)
                setPasswordResetTarget(null)
              }}
            >
              {t('إغلاق', 'Close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
