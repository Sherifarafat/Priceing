import * as React from 'react'
import {
  Plus,
  Users,
  Shield,
  KeyRound,
  Check,
  X,
  CreditCard,
  Copy,
  LogIn,
  Store,
  Layers,
  ShoppingBag,
  Building2,
  RefreshCw,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  User as UserIcon,
  Lock,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { LanguageSwitch } from '@/components/language-switch'
import { useSaaSStore } from '@/lib/saas-store'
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

export function StaffManagementView() {
  const { isAr, dir, t } = useLang()
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const {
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
  const merchantUsers = users.filter((u) => {
    if (currentUser.role === 'SUPER_ADMIN' && !currentUser.merchantId) return true
    return !u.merchantId || u.merchantId === merchantId
  })

  // Modals
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [createdUserSuccess, setCreatedUserSuccess] = React.useState<User | null>(null)
  const [editingPermissionsUser, setEditingPermissionsUser] = React.useState<User | null>(null)
  const [passwordResetTarget, setPasswordResetTarget] = React.useState<User | null>(null)
  const [passwordResetSuccess, setPasswordResetSuccess] = React.useState(false)

  // Form Fields
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('123456')
  const [pin, setPin] = React.useState('1234')
  const [role, setRole] = React.useState<UserRole>('CASHIER')
  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all')
  const [showAdvancedPerms, setShowAdvancedPerms] = React.useState(false)
  const [showPassword, setShowPassword] = React.useState(false)
  const [permissions, setPermissions] = React.useState<Record<StaffPermissionKey, boolean>>({
    'dashboard.view': false,
    'branches.view': false,
    'branches.manage': false,
    'products.view': true,
    'products.create': false,
    'products.edit': false,
    'products.delete': false,
    'categories.manage': false,
    'excel.import': false,
    'excel.bulk_edit': false,
    'excel.bulk_delete': false,
    'invoices.view': true,
    'invoices.issue': true,
    'invoices.design': false,
    'fees.manage': false,
    'staff.manage': false,
    'reports.view': false,
  })
  const [error, setError] = React.useState<string | null>(null)

  // Generate random 4-digit PIN
  const generateRandomPin = () => {
    const random = Math.floor(1000 + Math.random() * 9000).toString()
    setPin(random)
    toast.info(isAr ? `تم توليد PIN جديد: ${random}` : `Generated new PIN: ${random}`)
  }

  // Apply Role Preset Defaults
  const applyRolePreset = (newRole: UserRole) => {
    setRole(newRole)
    if (newRole === 'CASHIER') {
      setPermissions({
        'dashboard.view': false,
        'branches.view': false,
        'branches.manage': false,
        'products.view': true,
        'products.create': false,
        'products.edit': false,
        'products.delete': false,
        'categories.manage': false,
        'excel.import': false,
        'excel.bulk_edit': false,
        'excel.bulk_delete': false,
        'invoices.view': true,
        'invoices.issue': true,
        'invoices.design': false,
        'fees.manage': false,
        'staff.manage': false,
        'reports.view': false,
      })
    } else if (newRole === 'MERCHANT_STAFF') {
      setPermissions({
        'dashboard.view': true,
        'branches.view': true,
        'branches.manage': false,
        'products.view': true,
        'products.create': true,
        'products.edit': true,
        'products.delete': false,
        'categories.manage': true,
        'excel.import': true,
        'excel.bulk_edit': false,
        'excel.bulk_delete': false,
        'invoices.view': true,
        'invoices.issue': true,
        'invoices.design': false,
        'fees.manage': false,
        'staff.manage': false,
        'reports.view': true,
      })
    }
  }

  const openCreate = () => {
    setName('')
    setEmail('')
    setUsername('')
    setPassword('123456')
    setPin(Math.floor(1000 + Math.random() * 9000).toString())
    setSelectedBranchId(storeBranches[0]?.id || 'all')
    applyRolePreset('CASHIER')
    setShowAdvancedPerms(false)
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

    const created = createStaffUser({
      name: name.trim(),
      email: finalEmail,
      username: finalUsername,
      password: password.trim() || '123456',
      pin: pin.trim() || '1234',
      role,
      branchId: finalBranchId,
      merchantId: merchantId || merchant?.id || merchants[0]?.id || null,
      permissions,
    } as any)

    setIsCreateOpen(false)
    setCreatedUserSuccess(created)
    toast.success(
      isAr
        ? `تم إنشاء حساب "${created.name}" بنجاح!`
        : `Account for "${created.name}" created successfully!`
    )
  }

  const handleTogglePerm = (user: User, key: StaffPermissionKey) => {
    const current = user.permissions || ({} as Record<StaffPermissionKey, boolean>)
    const updated = { ...current, [key]: !current[key] }
    updateStaffPermissions(user.id, updated)
    if (editingPermissionsUser?.id === user.id) {
      setEditingPermissionsUser({ ...user, permissions: updated })
    }
    toast.success('Permissions updated')
  }

  const handlePasswordReset = (user: User) => {
    resetUserPassword(user.id)
    setPasswordResetTarget(user)
    setPasswordResetSuccess(true)
  }

  const handleLoginAsUser = (targetUser: User) => {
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

  // Group permissions by category
  const categoriesList = ['POS & Invoicing', 'Products Hub', 'Excel Operations', 'Store Management'] as const

  return (
    <>
      <Header>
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
        <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div>
            <h2 className='text-2xl font-black tracking-tight'>{t('إدارة الكاشير وفريق العمل', 'Cashiers & Staff Management')}</h2>
            <p className='text-xs text-muted-foreground mt-0.5'>
              {t(
                'إضافة كاشير لنقاط البيع ومشرفين لإدارة المتجر مع تخصيص الصلاحيات بدقة لكل حساب.',
                'Add cashiers, store supervisors, and customize granular permissions. Each user logs in and only sees their assigned view.'
              )}
            </p>
          </div>
          <Button
            size='sm'
            onClick={openCreate}
            className='bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl h-10 px-4 gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer'
          >
            <Plus className='size-4' />
            {t('إضافة كاشير أو موظف', 'Add Cashier or Staff')}
          </Button>
        </div>

        {/* Staff Members List */}
        <div className='grid gap-4'>
          {merchantUsers.length === 0 ? (
            <Card className='rounded-2xl border-border/80'>
              <CardContent className='p-8 text-center text-muted-foreground text-xs'>
                {t(
                  'لا يوجد موظفين مسجلين حالياً لهذا المتجر. اضغط على «إضافة كاشير أو موظف» لإنشاء أول حساب.',
                  'No team members found for this store. Click "Add Cashier or Staff" to create your first cashier account.'
                )}
              </CardContent>
            </Card>
          ) : (
            merchantUsers.map((member) => {
              const assignedBranch = branches.find((b) => b.id === member.branchId)
              const isManager = member.role === 'MERCHANT_MANAGER'
              const isCashier = member.role === 'CASHIER'

              return (
                <Card
                  key={member.id}
                  className='hover:border-primary/50 transition-all shadow-sm rounded-2xl bg-card border-border/80'
                >
                  <CardContent className='p-5 space-y-4'>
                    <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-4'>
                      <div className='flex items-start sm:items-center gap-3.5'>
                        <div
                          className={`flex size-11 items-center justify-center rounded-2xl font-black text-sm shrink-0 border ${
                            isCashier
                              ? 'bg-[#3EEA85]/15 text-[#3EEA85] border-[#3EEA85]/30'
                              : isManager
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black border-neutral-800'
                              : 'bg-primary/10 text-primary border-primary/20'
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

                        <div>
                          <div className='flex flex-wrap items-center gap-2'>
                            <h4 className='font-bold text-sm text-foreground'>{member.name}</h4>

                            {isManager && (
                              <Badge className='bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-[10px]'>
                                Store Owner / Manager
                              </Badge>
                            )}
                            {isCashier && (
                              <Badge className='bg-[#3EEA85]/20 text-[#3EEA85] border border-[#3EEA85]/30 font-bold text-[10px]'>
                                Cashier (POS)
                              </Badge>
                            )}
                            {member.role === 'MERCHANT_STAFF' && (
                              <Badge variant='secondary' className='font-bold text-[10px]'>
                                Store Staff
                              </Badge>
                            )}

                            {assignedBranch ? (
                              <Badge variant='outline' className='text-[10px] gap-1 text-muted-foreground'>
                                <Store className='size-3' />
                                {assignedBranch.name}
                              </Badge>
                            ) : (
                              <Badge variant='outline' className='text-[10px] text-muted-foreground'>
                                All Branches
                              </Badge>
                            )}
                          </div>

                          <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1'>
                            <span>
                              Email: <strong className='text-foreground'>{member.email}</strong>
                            </span>
                            {member.username && (
                              <span>
                                Username: <code className='rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-primary'>{member.username}</code>
                              </span>
                            )}
                            <span className='flex items-center gap-1'>
                              POS PIN: <code className='rounded bg-[#3EEA85]/15 text-[#3EEA85] px-1.5 py-0.5 font-mono text-[11px] font-bold'>{member.pin || '1234'}</code>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className='flex flex-wrap items-center gap-2'>
                        <Button
                          size='sm'
                          variant='outline'
                          className='h-8 text-xs px-2.5 gap-1.5 rounded-xl border-border/80 hover:bg-[#3EEA85]/10 hover:text-[#3EEA85]'
                          onClick={() => handleLoginAsUser(member)}
                        >
                          <LogIn className='size-3.5 text-primary' /> Log in as this user
                        </Button>

                        {!isManager && (
                          <>
                            <Button
                              size='sm'
                              variant='outline'
                              className='h-8 text-xs px-2.5 gap-1.5 rounded-xl border-border/80'
                              onClick={() => handlePasswordReset(member)}
                            >
                              <KeyRound className='size-3.5' /> Reset Pass
                            </Button>
                            <Button
                              size='sm'
                              variant='secondary'
                              className='h-8 text-xs px-2.5 gap-1.5 rounded-xl'
                              onClick={() => setEditingPermissionsUser(member)}
                            >
                              <Shield className='size-3.5' /> Permissions
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Permissions Badges */}
                    {!isManager && (
                      <div className='border-t border-border/60 pt-3'>
                        <div className='flex items-center justify-between mb-2'>
                          <span className='text-[10px] font-bold text-muted-foreground uppercase tracking-wider'>
                            Assigned Permissions (Click badge to toggle):
                          </span>
                        </div>
                        <div className='flex flex-wrap gap-1.5'>
                          {ALL_STAFF_PERMISSIONS.map(({ key, label }) => {
                            const granted = member.permissions?.[key] ?? false
                            return (
                              <Badge
                                key={key}
                                variant={granted ? 'default' : 'outline'}
                                className={`text-[10px] cursor-pointer transition-all ${
                                  granted
                                    ? 'bg-[#3EEA85] text-black font-semibold shadow-sm'
                                    : 'text-muted-foreground opacity-50 hover:opacity-80'
                                }`}
                                onClick={() => handleTogglePerm(member, key)}
                              >
                                {granted ? <Check className='size-2.5 mr-1' /> : <X className='size-2.5 mr-1' />}
                                {label}
                              </Badge>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      </Main>

      {/* Add Cashier / Staff Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent
          className='max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl p-0 border border-border/70 shadow-2xl bg-background'
          dir={dir}
        >
          <form onSubmit={handleCreate}>
            {/* Modal Header */}
            <div className='p-6 pb-4 border-b border-border/60 bg-muted/20'>
              <div className='flex items-center gap-3'>
                <div className='size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20'>
                  {role === 'CASHIER' ? (
                    <ShoppingBag className='size-5 text-emerald-500' />
                  ) : (
                    <ShieldCheck className='size-5 text-primary' />
                  )}
                </div>
                <div>
                  <DialogTitle className='text-lg font-black text-foreground'>
                    {role === 'CASHIER'
                      ? t('إضافة كاشير جديد لنقطة البيع', 'Add New POS Cashier')
                      : t('إضافة موظف جديد للمتجر', 'Add New Store Staff')}
                  </DialogTitle>
                  <DialogDescription className='text-xs text-muted-foreground mt-0.5'>
                    {role === 'CASHIER'
                      ? t(
                          'تسجيل كاشير جديد بالرقم السري (PIN) للدخول الفوري لنقطة البيع وإجراء العمليات',
                          'Register a new cashier with quick PIN access to the POS terminal'
                        )
                      : t(
                          'إنشاء حساب موظف لإدارة المتجر والمنتجات والتقارير بصلاحيات مخصصة',
                          'Create staff credentials to manage products and store operations'
                        )}
                  </DialogDescription>
                </div>
              </div>
            </div>

            <div className='p-6 space-y-4 text-xs'>
              {error && (
                <div className='p-3 text-xs text-destructive rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center gap-2'>
                  <X className='size-4 shrink-0' />
                  <span>{error}</span>
                </div>
              )}

              {/* 1. الدور الوظيفي (Role Selection) */}
              <div>
                <label className='font-bold block mb-2 text-foreground text-xs'>
                  {t('نوع الحساب والوظيفة', 'Account Role & Type')}
                </label>
                <div className='grid grid-cols-2 gap-3'>
                  <button
                    type='button'
                    onClick={() => applyRolePreset('CASHIER')}
                    className={`relative p-3.5 rounded-2xl border text-start transition-all cursor-pointer flex flex-col justify-between ${
                      role === 'CASHIER'
                        ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15 ring-2 ring-emerald-500/50 shadow-sm'
                        : 'border-border/80 bg-card hover:bg-muted/40 hover:border-border'
                    }`}
                  >
                    <div>
                      <div className='flex items-center justify-between mb-1.5'>
                        <div className='flex items-center gap-2 font-black text-sm text-foreground'>
                          <ShoppingBag className='size-4 text-emerald-500' />
                          <span>{t('كاشير (POS)', 'Cashier (POS)')}</span>
                        </div>
                        {role === 'CASHIER' && (
                          <span className='size-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px]'>
                            <Check className='size-3 stroke-[3]' />
                          </span>
                        )}
                      </div>
                      <p className='text-[11px] text-muted-foreground leading-snug'>
                        {t(
                          'نقطة البيع، مسح الباركود، وإصدار الفواتير والإيصالات بالـ PIN.',
                          'POS checkout, barcode scanning, and instant PIN login.'
                        )}
                      </p>
                    </div>
                    <Badge variant='outline' className='mt-2.5 self-start text-[9px] border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold'>
                      {t('موصى به لنقاط البيع', 'Recommended for POS')}
                    </Badge>
                  </button>

                  <button
                    type='button'
                    onClick={() => applyRolePreset('MERCHANT_STAFF')}
                    className={`relative p-3.5 rounded-2xl border text-start transition-all cursor-pointer flex flex-col justify-between ${
                      role === 'MERCHANT_STAFF'
                        ? 'border-primary bg-primary/10 ring-2 ring-primary/40 shadow-sm'
                        : 'border-border/80 bg-card hover:bg-muted/40 hover:border-border'
                    }`}
                  >
                    <div>
                      <div className='flex items-center justify-between mb-1.5'>
                        <div className='flex items-center gap-2 font-black text-sm text-foreground'>
                          <ShieldCheck className='size-4 text-primary' />
                          <span>{t('موظف إدارة / متجر', 'Store Staff')}</span>
                        </div>
                        {role === 'MERCHANT_STAFF' && (
                          <span className='size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px]'>
                            <Check className='size-3 stroke-[3]' />
                          </span>
                        )}
                      </div>
                      <p className='text-[11px] text-muted-foreground leading-snug'>
                        {t(
                          'إدارة المنتجات والأسعار والتصنيفات ومتابعة التقارير التشغيلية.',
                          'Manage catalog, inventory, pricing, and reports.'
                        )}
                      </p>
                    </div>
                    <Badge variant='outline' className='mt-2.5 self-start text-[9px] border-border text-muted-foreground font-bold'>
                      {t('إدارة العمليات', 'Operations')}
                    </Badge>
                  </button>
                </div>
              </div>

              {/* 2. بيانات الكاشير الأساسية (Profile & POS PIN) */}
              <div className='p-4 rounded-2xl border border-border/80 bg-card space-y-3.5'>
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-3.5'>
                  {/* Name */}
                  <div className='sm:col-span-2'>
                    <label className='font-bold block mb-1.5 text-foreground text-xs'>
                      {role === 'CASHIER'
                        ? t('اسم الكاشير بالكامل *', 'Cashier Full Name *')
                        : t('اسم الموظف بالكامل *', 'Staff Full Name *')}
                    </label>
                    <div className='relative'>
                      <UserIcon className='absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground' />
                      <Input
                        required
                        placeholder={
                          role === 'CASHIER'
                            ? (isAr ? 'مثال: محمد أحمد' : 'e.g. Mohamed Ahmed')
                            : (isAr ? 'مثال: كريم عادل' : 'e.g. Kareem Adel')
                        }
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
                        className='ps-9 text-xs h-10 rounded-xl bg-background border-border/80 focus-visible:ring-primary font-medium'
                      />
                    </div>
                  </div>

                  {/* POS PIN */}
                  <div>
                    <div className='flex items-center justify-between mb-1.5'>
                      <label className='font-bold text-foreground text-xs flex items-center gap-1.5'>
                        <KeyRound className='size-3.5 text-emerald-500' />
                        <span>{t('الرقم السري لنقطة البيع (PIN) *', 'POS Quick PIN *')}</span>
                      </label>
                      <button
                        type='button'
                        onClick={generateRandomPin}
                        className='text-[10px] text-primary hover:underline flex items-center gap-1 cursor-pointer font-semibold'
                        title={t('توليد رقم عشوائي', 'Generate Random PIN')}
                      >
                        <RefreshCw className='size-2.5' />
                        {t('توليد جديد', 'New PIN')}
                      </button>
                    </div>
                    <div className='relative'>
                      <Input
                        type='text'
                        inputMode='numeric'
                        maxLength={6}
                        placeholder='1234'
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                        className='text-center text-sm tracking-[0.35em] font-mono font-black h-10 rounded-xl bg-emerald-500/5 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 focus-visible:ring-emerald-500'
                      />
                    </div>
                    <p className='text-[10px] text-muted-foreground mt-1'>
                      {t('رمز الدخول السريع (4-6 أرقام) من شاشة الكاشير.', '4-6 digits quick login on POS terminal.')}
                    </p>
                  </div>

                  {/* Branch */}
                  <div>
                    <label className='font-bold block mb-1.5 text-foreground text-xs flex items-center gap-1.5'>
                      <Building2 className='size-3.5 text-muted-foreground' />
                      <span>{t('الفرع المخصص', 'Assigned Branch')}</span>
                    </label>
                    <select
                      value={selectedBranchId}
                      onChange={(e) => setSelectedBranchId(e.target.value)}
                      className='w-full rounded-xl border border-border/80 bg-background px-3 h-10 text-xs text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary'
                    >
                      <option value='all'>{t('جميع الفروع', 'All Branches')}</option>
                      {storeBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <p className='text-[10px] text-muted-foreground mt-1'>
                      {t('يحدد الفواتير والوردية التابعة لهذا الكاشير.', 'Restricts sales & shifts to this branch.')}
                    </p>
                  </div>
                </div>
              </div>

              {/* 3. بيانات الدخول الإضافية (Credentials: Username & Password) */}
              <div className='p-4 rounded-2xl border border-border/80 bg-card/60 space-y-3'>
                <div className='flex items-center justify-between'>
                  <span className='font-bold text-xs text-foreground flex items-center gap-1.5'>
                    <Lock className='size-3.5 text-muted-foreground' />
                    {t('بيانات تسجيل الدخول (تلقائية)', 'Login Credentials (Auto-generated)')}
                  </span>
                  <span className='text-[10px] text-muted-foreground font-mono'>
                    {username ? `@${username}` : ''}
                  </span>
                </div>

                <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                  <div>
                    <label className='text-[11px] font-semibold block mb-1 text-muted-foreground'>
                      {t('اسم المستخدم', 'Username')}
                    </label>
                    <Input
                      placeholder='e.g. mohamed_pos'
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className='text-xs h-9 rounded-xl font-mono bg-background'
                    />
                  </div>

                  <div>
                    <div className='flex items-center justify-between mb-1'>
                      <label className='text-[11px] font-semibold text-muted-foreground'>
                        {t('كلمة المرور', 'Password')}
                      </label>
                      <button
                        type='button'
                        onClick={() => setShowPassword(!showPassword)}
                        className='text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer'
                      >
                        {showPassword ? <EyeOff className='size-2.5' /> : <Eye className='size-2.5' />}
                        {showPassword ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}
                      </button>
                    </div>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className='text-xs h-9 rounded-xl font-mono bg-background'
                    />
                  </div>
                </div>
              </div>

              {/* 4. الصلاحيات المتقدمة (Collapsible Accordion) */}
              <div className='rounded-2xl border border-border/80 bg-card overflow-hidden'>
                <button
                  type='button'
                  onClick={() => setShowAdvancedPerms(!showAdvancedPerms)}
                  className='w-full p-3.5 flex items-center justify-between text-start hover:bg-muted/40 transition-colors cursor-pointer'
                >
                  <div className='flex items-center gap-2'>
                    <Shield className='size-4 text-primary' />
                    <div>
                      <span className='font-bold text-xs text-foreground block'>
                        {t('تخصيص الصلاحيات المتقدمة (اختياري)', 'Granular Permissions (Optional)')}
                      </span>
                      <span className='text-[10px] text-muted-foreground'>
                        {role === 'CASHIER'
                          ? t('مضبوطة تلقائياً بما يناسب الكاشير (يمكنك التعديل عليها)', 'Pre-configured for Cashier (optional override)')
                          : t('مضبوطة تلقائياً لموظف إدارة المتجر', 'Pre-configured for Store Staff')}
                      </span>
                    </div>
                  </div>
                  <div className='flex items-center gap-2'>
                    <Badge variant='outline' className='text-[10px] font-mono'>
                      {Object.values(permissions).filter(Boolean).length} {t('مفعل', 'Active')}
                    </Badge>
                    {showAdvancedPerms ? (
                      <ChevronUp className='size-4 text-muted-foreground' />
                    ) : (
                      <ChevronDown className='size-4 text-muted-foreground' />
                    )}
                  </div>
                </button>

                {showAdvancedPerms && (
                  <div className='p-3.5 pt-0 border-t border-border/60 space-y-3 mt-3 animate-in fade-in-50 duration-200'>
                    <div className='flex items-center justify-between pb-2 border-b border-border/50'>
                      <span className='text-[11px] text-muted-foreground'>
                        {t('تحكم دقيق في كل عملية بالنظام:', 'Fine-grained access toggles:')}
                      </span>
                      <div className='flex items-center gap-2'>
                        <button
                          type='button'
                          onClick={() => {
                            const allOn = { ...permissions }
                            ALL_STAFF_PERMISSIONS.forEach((p) => { allOn[p.key] = true })
                            setPermissions(allOn)
                          }}
                          className='text-[11px] text-primary hover:underline font-bold cursor-pointer'
                        >
                          {t('تفعيل الكل', 'Enable All')}
                        </button>
                        <span className='text-muted-foreground'>•</span>
                        <button
                          type='button'
                          onClick={() => {
                            const allOff = { ...permissions }
                            ALL_STAFF_PERMISSIONS.forEach((p) => { allOff[p.key] = false })
                            setPermissions(allOff)
                          }}
                          className='text-[11px] text-muted-foreground hover:underline cursor-pointer'
                        >
                          {t('تعطيل الكل', 'Clear All')}
                        </button>
                      </div>
                    </div>

                    <div className='space-y-3 max-h-[220px] overflow-y-auto pe-1'>
                      {categoriesList.map((cat) => {
                        const catPerms = ALL_STAFF_PERMISSIONS.filter((p) => p.category === cat)
                        return (
                          <div key={cat} className='rounded-xl border border-border/60 p-2.5 bg-muted/20'>
                            <h5 className='font-bold text-[10px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5'>
                              <Layers className='size-3 text-primary' /> {cat}
                            </h5>
                            <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                              {catPerms.map(({ key, label, desc }) => (
                                <div
                                  key={key}
                                  className='flex items-center justify-between gap-2 p-2 rounded-lg border border-border/50 bg-background text-xs'
                                >
                                  <div className='pe-1 min-w-0'>
                                    <p className='font-bold text-[11px] leading-tight text-foreground truncate'>{label}</p>
                                    <p className='text-[9px] text-muted-foreground truncate'>{desc}</p>
                                  </div>
                                  <Switch
                                    checked={permissions[key] ?? false}
                                    onCheckedChange={(checked) =>
                                      setPermissions((prev) => ({ ...prev, [key]: checked }))
                                    }
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className='p-4 px-6 border-t border-border/60 bg-muted/20 flex items-center justify-end gap-2.5'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setIsCreateOpen(false)}
                className='rounded-xl h-10 px-4'
              >
                {t('إلغاء', 'Cancel')}
              </Button>
              <Button
                type='submit'
                size='sm'
                className='rounded-xl h-10 px-5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer'
              >
                <Plus className='size-4' />
                {role === 'CASHIER'
                  ? t('حفظ وإضافة الكاشير', 'Save & Add Cashier')
                  : t('إنشاء حساب الموظف', 'Create Staff Account')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Success Dialog with Login Credentials */}
      <Dialog
        open={!!createdUserSuccess}
        onOpenChange={(open) => !open && setCreatedUserSuccess(null)}
      >
        <DialogContent className='max-w-md rounded-3xl p-6 border border-border/70 shadow-2xl bg-background' dir={dir}>
          <DialogHeader className='text-start'>
            <div className='size-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-2'>
              <CheckCircle2 className='size-6' />
            </div>
            <DialogTitle className='text-lg font-black text-foreground'>
              {t('تم إنشاء حساب الكاشير بنجاح!', 'Account Created Successfully!')}
            </DialogTitle>
            <DialogDescription className='text-xs text-muted-foreground'>
              {t(
                'تم حفظ بيانات الحساب. يمكنك مشاركة الرمز السري وبيانات الدخول مع الكاشير أو تسجيل الدخول فوراً لتجربة شاشة نقطة البيع.',
                'The account is ready. Share these credentials or launch the POS terminal directly.'
              )}
            </DialogDescription>
          </DialogHeader>

          {createdUserSuccess && (
            <div className='my-3 space-y-4 text-xs'>
              {/* Cashier Badge Card */}
              <div className='p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 space-y-3'>
                <div className='flex items-center justify-between'>
                  <span className='text-muted-foreground font-medium'>{t('الاسم:', 'Name:')}</span>
                  <strong className='text-foreground font-black text-sm'>{createdUserSuccess.name}</strong>
                </div>
                <div className='flex items-center justify-between'>
                  <span className='text-muted-foreground font-medium'>{t('الدور:', 'Role:')}</span>
                  <Badge className='bg-emerald-500 text-white font-bold text-[10px]'>
                    {createdUserSuccess.role === 'CASHIER' ? t('كاشير (POS)', 'Cashier') : createdUserSuccess.role}
                  </Badge>
                </div>

                {/* Prominent PIN Box */}
                <div className='p-3 rounded-xl bg-background border border-emerald-500/40 flex items-center justify-between'>
                  <div>
                    <span className='text-[10px] text-muted-foreground block font-bold'>
                      {t('رمز الدخول السريع (POS PIN):', 'Quick Login PIN:')}
                    </span>
                    <span className='text-xl font-mono font-black tracking-widest text-emerald-600 dark:text-emerald-400'>
                      {createdUserSuccess.pin || '1234'}
                    </span>
                  </div>
                  <Button
                    size='sm'
                    variant='outline'
                    className='h-8 text-xs gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                    onClick={() =>
                      copyToClipboard(createdUserSuccess.pin || '1234', t('الرمز السري PIN', 'POS PIN'))
                    }
                  >
                    <Copy className='size-3' />
                    {t('نسخ الرمز', 'Copy PIN')}
                  </Button>
                </div>

                {/* Username & Password */}
                <div className='pt-1 space-y-2 border-t border-border/50 text-[11px]'>
                  <div className='flex items-center justify-between'>
                    <span className='text-muted-foreground'>{t('اسم المستخدم:', 'Username:')}</span>
                    <div className='flex items-center gap-1.5'>
                      <code className='rounded bg-muted px-2 py-0.5 font-mono font-bold text-foreground'>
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
                    <div className='flex items-center gap-1.5'>
                      <code className='rounded bg-muted px-2 py-0.5 font-mono font-bold text-foreground'>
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
              </div>

              <div className='flex flex-col gap-2 pt-1'>
                <Button
                  className='w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer'
                  onClick={() => {
                    const target = createdUserSuccess
                    setCreatedUserSuccess(null)
                    handleLoginAsUser(target)
                  }}
                >
                  <LogIn className='size-4' />
                  {t('تسجيل الدخول وفتح نقطة البيع (POS) الآن', 'Launch POS as this Cashier Now')}
                </Button>
                <Button
                  variant='outline'
                  className='w-full h-10 rounded-xl'
                  onClick={() => setCreatedUserSuccess(null)}
                >
                  {t('إغلاق ومتابعة', 'Close & Continue')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Permissions Modal */}
      <Dialog
        open={!!editingPermissionsUser}
        onOpenChange={(open) => !open && setEditingPermissionsUser(null)}
      >
        <DialogContent className='max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl p-6'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2'>
              <Shield className='size-5 text-primary' /> Permissions for {editingPermissionsUser?.name}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Toggle permissions individually. Changes reflect immediately in this user&apos;s active session.
            </DialogDescription>
          </DialogHeader>

          <div className='my-3 space-y-4'>
            {categoriesList.map((cat) => {
              const catPerms = ALL_STAFF_PERMISSIONS.filter((p) => p.category === cat)
              return (
                <div key={cat} className='rounded-2xl border border-border/70 p-3 bg-muted/20'>
                  <h5 className='font-bold text-[11px] uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5'>
                    <Layers className='size-3 text-primary' /> {cat}
                  </h5>
                  <div className='grid grid-cols-1 sm:grid-cols-2 gap-2'>
                    {catPerms.map(({ key, label, desc }) => {
                      const granted = editingPermissionsUser?.permissions?.[key] ?? false
                      return (
                        <div
                          key={key}
                          className='flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border/50 bg-card text-xs'
                        >
                          <div className='pr-2'>
                            <p className='font-bold text-xs leading-none text-foreground'>{label}</p>
                            <p className='text-[10px] text-muted-foreground mt-0.5 line-clamp-1'>{desc}</p>
                          </div>
                          <Switch
                            checked={granted}
                            onCheckedChange={() =>
                              editingPermissionsUser &&
                              handleTogglePerm(editingPermissionsUser, key)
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

          <DialogFooter>
            <Button size='sm' className='rounded-xl' onClick={() => setEditingPermissionsUser(null)}>
              Done
            </Button>
          </DialogFooter>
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
        <DialogContent className='max-w-sm rounded-3xl p-6'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-[#3EEA85]'>
              <Check className='size-5' /> Password Reset Issued
            </DialogTitle>
            <DialogDescription className='text-xs'>
              The password for <strong>{passwordResetTarget?.email}</strong> has been reset to default{' '}
              <code className='rounded bg-muted px-1.5 py-0.5 font-mono font-bold text-foreground'>
                123456
              </code>
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              size='sm'
              className='rounded-xl'
              onClick={() => {
                setPasswordResetSuccess(false)
                setPasswordResetTarget(null)
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
