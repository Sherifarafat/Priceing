import * as React from 'react'
import { BrandLoader } from '@/components/brand-loader'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Clock,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Store,
  User as UserIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSaaSStore } from '@/lib/saas-store'
import { useDirection } from '@/context/direction-provider'
import {
  createLocalDemoSession,
  getLocalDemoState,
  isLocalDemoActive,
} from '@/lib/local-demo-sandbox'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'

const BUSINESS_TYPES = [
  { value: 'Supermarket & Groceries', en: 'Supermarket & Groceries', ar: 'سوبر ماركت وبقالة' },
  { value: 'Cosmetics & Beauty', en: 'Cosmetics & Beauty', ar: 'مستحضرات تجميل وعطور' },
  { value: 'Fashion & Apparel', en: 'Fashion & Apparel', ar: 'ملابس وأزياء' },
  { value: 'Electronics & Tech', en: 'Electronics & Tech', ar: 'إلكترونيات وموبايلات' },
  { value: 'Pharmacy & Health', en: 'Pharmacy & Health', ar: 'صيدلية وعناية صحية' },
  { value: 'Retail Store', en: 'General Retail Store', ar: 'متجر تجزئة عام' },
] as const

const formCopy = {
  en: {
    ownerLabel: 'Your Name',
    ownerPlaceholder: 'e.g. Sherif Arafat',
    emailLabel: 'Work Email',
    emailPlaceholder: 'you@store.com',
    phoneLabel: 'Phone / WhatsApp',
    phonePlaceholder: '0100 123 4567',
    storeLabel: 'Store Name',
    storePlaceholder: 'e.g. Green Mart Cairo',
    typeLabel: 'Business Type',
    addressLabel: 'City / Address',
    addressPlaceholder: 'e.g. Maadi, Cairo',
    branchesLabel: 'Branches',
    submit: 'Start Free Demo (24h)',
    submitting: 'Launching your demo store...',
    errName: 'Please enter your name.',
    errEmail: 'Please enter a valid email.',
    errPhone: 'Please enter your phone number.',
    errStore: 'Please enter your store name.',
    expiredNotice:
      'Your 24-hour Free Demo session has ended. Enter your details below to launch a fresh local demo.',
    resumeTitle: 'You already have an active 24h Demo store',
    resumeBtn: 'Continue to Demo',
    success: (store: string) =>
      `Welcome! "${store}" 24-hour local demo is ready — POS PIN: 1234`,
  },
  ar: {
    ownerLabel: 'اسمك بالكامل',
    ownerPlaceholder: 'مثال: شريف عرفات',
    emailLabel: 'البريد الإلكتروني',
    emailPlaceholder: 'you@store.com',
    phoneLabel: 'رقم الموبايل / واتساب',
    phonePlaceholder: '0100 123 4567',
    storeLabel: 'اسم المتجر',
    storePlaceholder: 'مثال: جرين مارت المعادي',
    typeLabel: 'نوع النشاط',
    addressLabel: 'المدينة / العنوان',
    addressPlaceholder: 'مثال: المعادي، القاهرة',
    branchesLabel: 'عدد الفروع',
    submit: 'ابدأ تجربة ديمو مجانية (24 ساعة)',
    submitting: 'جاري تجهيز متجرك التجريبي...',
    errName: 'يرجى إدخال اسمك.',
    errEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    errPhone: 'يرجى إدخال رقم الموبايل.',
    errStore: 'يرجى إدخال اسم المتجر.',
    expiredNotice:
      'انتهت مدة تجربة الديمو (24 ساعة). سجّل بياناتك بالأسفل لبدء تجربة ديمو جديدة.',
    resumeTitle: 'لديك بالفعل متجر ديمو نشط على هذا الجهاز',
    resumeBtn: 'استكمال الديمو',
    success: (store: string) =>
      `أهلاً بك! متجر "${store}" جاهز للتجربة المحلية لمدة 24 ساعة — رمز الكاشير: 1234`,
  },
} as const

type DemoFormValues = {
  ownerName: string
  email: string
  phone: string
  storeName: string
  businessType: string
  address: string
  branchesCount: number
}

interface SignUpFormProps extends React.HTMLAttributes<HTMLFormElement> {
  storeLogo?: string
}

export function SignUpForm({
  className,
  storeLogo,
  ...props
}: SignUpFormProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const navigate = useNavigate()
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const t = formCopy[isAr ? 'ar' : 'en']

  const isExpiredQuery =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('demoExpired') === '1'
  const activeDemo = React.useMemo(
    () => (isLocalDemoActive() ? getLocalDemoState() : null),
    []
  )

  const formSchema = React.useMemo(
    () =>
      z.object({
        ownerName: z.string().trim().min(2, t.errName),
        email: z.email({
          error: () => t.errEmail,
        }),
        phone: z.string().trim().min(7, t.errPhone),
        storeName: z.string().trim().min(2, t.errStore),
        businessType: z.string().min(1),
        address: z.string().trim().optional().default(''),
        branchesCount: z.number().min(1).max(5),
      }),
    [t]
  )

  const form = useForm<DemoFormValues>({
    resolver: zodResolver(formSchema) as any,
    defaultValues: {
      ownerName: '',
      email: '',
      phone: '',
      storeName: '',
      businessType: 'Supermarket & Groceries',
      address: '',
      branchesCount: 1,
    },
  })

  async function onSubmit(data: DemoFormValues) {
    setIsLoading(true)
    try {
      const demo = createLocalDemoSession({
        ownerName: data.ownerName,
        email: data.email,
        phone: data.phone,
        storeName: data.storeName,
        storeLogo,
        businessType: data.businessType,
        address: data.address,
        branchesCount: data.branchesCount,
        isAr,
      })

      await useSaaSStore.getState().fetchFromBackend()
      useSaaSStore.getState().switchUser(demo.userId)

      toast.success(t.success(demo.merchant.name))
      navigate({ to: '/dashboard', replace: true })
    } catch (err: any) {
      toast.error(err?.message || 'Failed to launch demo')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='space-y-4'>
      {isExpiredQuery && (
        <div className='rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2'>
          <Clock className='size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400' />
          <span>{t.expiredNotice}</span>
        </div>
      )}

      {activeDemo && (
        <div className='rounded-2xl border border-[#00D632]/40 bg-[#00D632]/10 px-3.5 py-2.5 flex items-center justify-between gap-2'>
          <div className='min-w-0'>
            <p className='text-xs font-bold text-foreground truncate'>{t.resumeTitle}</p>
            <p className='text-[11px] text-muted-foreground truncate'>{activeDemo.merchant.name}</p>
          </div>
          <Button
            type='button'
            size='sm'
            onClick={() => navigate({ to: '/dashboard' })}
            className='h-8 rounded-xl bg-[#00D632] hover:bg-[#19e848] text-[#051207] font-bold text-xs shrink-0 cursor-pointer'
          >
            {t.resumeBtn}
          </Button>
        </div>
      )}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className={cn('space-y-3.5', className)}
          {...props}
        >
          {/* Row 1: Your Name + Phone */}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
            <FormField
              control={form.control}
              name='ownerName'
              render={({ field }) => (
                <FormItem>
                  <FormLabel className='text-xs font-semibold text-foreground'>
                    {t.ownerLabel}
                  </FormLabel>
                  <FormControl>
                    <div className='relative'>
                      <UserIcon className='size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
                      <Input
                        placeholder={t.ownerPlaceholder}
                        className='ps-9 h-10 rounded-xl text-xs bg-muted/40 dark:bg-muted/20 border-border/80 focus-visible:border-[#00D632] focus-visible:ring-[#00D632]/30'
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage className='text-[11px]' />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='phone'
              render={({ field }) => (
                <FormItem>
                  <FormLabel className='text-xs font-semibold text-foreground'>
                    {t.phoneLabel}
                  </FormLabel>
                  <FormControl>
                    <div className='relative'>
                      <Phone className='size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
                      <Input
                        dir='ltr'
                        placeholder={t.phonePlaceholder}
                        className='ps-9 h-10 rounded-xl text-xs bg-muted/40 dark:bg-muted/20 border-border/80 focus-visible:border-[#00D632] focus-visible:ring-[#00D632]/30'
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage className='text-[11px]' />
                </FormItem>
              )}
            />
          </div>

          {/* Row 2: Email */}
          <FormField
            control={form.control}
            name='email'
            render={({ field }) => (
              <FormItem>
                <FormLabel className='text-xs font-semibold text-foreground'>
                  {t.emailLabel}
                </FormLabel>
                <FormControl>
                  <div className='relative'>
                    <Mail className='size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
                    <Input
                      dir='ltr'
                      placeholder={t.emailPlaceholder}
                      className='ps-9 h-10 rounded-xl text-xs bg-muted/40 dark:bg-muted/20 border-border/80 focus-visible:border-[#00D632] focus-visible:ring-[#00D632]/30'
                      {...field}
                    />
                  </div>
                </FormControl>
                <FormMessage className='text-[11px]' />
              </FormItem>
            )}
          />

          {/* Row 3: Store Name + Business Type */}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
            <FormField
              control={form.control}
              name='storeName'
              render={({ field }) => (
                <FormItem>
                  <FormLabel className='text-xs font-semibold text-foreground'>
                    {t.storeLabel}
                  </FormLabel>
                  <FormControl>
                    <div className='relative'>
                      <Store className='size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
                      <Input
                        placeholder={t.storePlaceholder}
                        className='ps-9 h-10 rounded-xl text-xs bg-muted/40 dark:bg-muted/20 border-border/80 focus-visible:border-[#00D632] focus-visible:ring-[#00D632]/30'
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage className='text-[11px]' />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='businessType'
              render={({ field }) => (
                <FormItem>
                  <FormLabel className='text-xs font-semibold text-foreground'>
                    {t.typeLabel}
                  </FormLabel>
                  <FormControl>
                    <select
                      value={field.value}
                      onChange={field.onChange}
                      className='w-full h-10 px-3 rounded-xl text-xs bg-muted/40 dark:bg-muted/20 border border-border/80 text-foreground focus:outline-none focus:border-[#00D632]'
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt.value} value={bt.value} className='bg-background text-foreground'>
                          {isAr ? bt.ar : bt.en}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage className='text-[11px]' />
                </FormItem>
              )}
            />
          </div>

          {/* Row 4: Address + Branches Count */}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
            <FormField
              control={form.control}
              name='address'
              render={({ field }) => (
                <FormItem>
                  <FormLabel className='text-xs font-semibold text-foreground'>
                    {t.addressLabel}
                  </FormLabel>
                  <FormControl>
                    <div className='relative'>
                      <MapPin className='size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2' />
                      <Input
                        placeholder={t.addressPlaceholder}
                        className='ps-9 h-10 rounded-xl text-xs bg-muted/40 dark:bg-muted/20 border-border/80 focus-visible:border-[#00D632] focus-visible:ring-[#00D632]/30'
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage className='text-[11px]' />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='branchesCount'
              render={({ field }) => (
                <FormItem>
                  <FormLabel className='text-xs font-semibold text-foreground'>
                    {t.branchesLabel}
                  </FormLabel>
                  <div className='grid grid-cols-4 gap-1.5'>
                    {[1, 2, 3, 5].map((count) => {
                      const active = field.value === count
                      return (
                        <button
                          key={count}
                          type='button'
                          onClick={() => field.onChange(count)}
                          className={cn(
                            'h-10 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                            active
                              ? 'bg-[#111111] text-[#00D632] border-[#111111] dark:bg-[#00D632] dark:text-[#051207] dark:border-[#00D632]'
                              : 'bg-muted/40 text-foreground border-border/80 hover:border-foreground/40'
                          )}
                        >
                          {count === 5 ? '5+' : count}
                        </button>
                      )
                    })}
                  </div>
                </FormItem>
              )}
            />
          </div>

          <Button
            type='submit'
            disabled={isLoading}
            className='mt-2 w-full h-11 rounded-2xl bg-[#00D632] hover:bg-[#19e848] text-[#061006] font-extrabold text-xs sm:text-sm shadow-sm transition-all active:scale-[0.99] cursor-pointer gap-2'
          >
            {isLoading ? (
              <>
                <BrandLoader className='size-5' />
                <span>{t.submitting}</span>
              </>
            ) : (
              <>
                <Sparkles className='size-4' />
                <span>{t.submit}</span>
                <ArrowRight className={cn('size-4', isAr && 'rotate-180')} />
              </>
            )}
          </Button>
        </form>
      </Form>
    </div>
  )
}
