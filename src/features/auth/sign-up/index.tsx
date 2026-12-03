import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { Camera, Store, X } from 'lucide-react'
import { toast } from 'sonner'
import { ThemeSwitch } from '@/components/theme-switch'
import { LanguageSwitch } from '@/components/language-switch'
import { GreenScanLogo } from '@/components/green-scan-logo'
import { useDirection } from '@/context/direction-provider'
import { SignUpForm } from './components/sign-up-form'

const APPLE_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "SF Arabic", "Helvetica Neue", system-ui, sans-serif'

const demoCopy = {
  en: {
    title: 'Start Free Demo',
    subPrefix: 'Enter your details & store info to launch a full 24-hour',
    subSuffix: 'merchant demo — saved 100% locally on your device.',
    haveAccount: 'Already a Green Scan merchant?',
    login: 'Log in',
    uploadLogo: 'Add store logo',
    changeLogo: 'Change logo',
    invalidImage: 'Please choose a valid image file.',
  },
  ar: {
    title: 'ابدأ تجربة ديمو مجانية',
    subPrefix: 'سجّل بياناتك وبيانات متجرك وافتح تجربة تاجر كاملة لمدة 24 ساعة في',
    subSuffix: '— كل شغلك محفوظ محلياً على جهازك فقط.',
    haveAccount: 'عندك حساب تاجر بالفعل؟',
    login: 'تسجيل الدخول',
    uploadLogo: 'إضافة لوجو المتجر',
    changeLogo: 'تغيير اللوجو',
    invalidImage: 'يرجى اختيار ملف صورة صحيح.',
  },
} as const

/**
 * Compresses & crops uploaded store logo into a crisp 256x256 square data URL
 * so it persists cleanly in localStorage and looks sharp in sidebar, POS, and PDFs.
 */
function resizeLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image'))
      img.onload = () => {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result || ''))
          return
        }
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2
        ctx.clearRect(0, 0, size, size)
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        try {
          resolve(canvas.toDataURL('image/webp', 0.88))
        } catch {
          resolve(canvas.toDataURL('image/png'))
        }
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

export function SignUp() {
  const { dir } = useDirection()
  const isAr = dir === 'rtl'
  const t = demoCopy[isAr ? 'ar' : 'en']

  const [storeLogo, setStoreLogo] = React.useState<string>('')
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error(t.invalidImage)
      return
    }
    try {
      const dataUrl = await resizeLogoFile(file)
      setStoreLogo(dataUrl)
    } catch {
      toast.error(t.invalidImage)
    }
  }

  return (
    <div
      dir={dir}
      style={{
        fontFamily: APPLE_FONT_STACK,
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
      }}
      className='relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-[#F5F6F7] dark:bg-[#061006] overflow-hidden'
    >
      {/* Top Bar: Green Scan Logo + Language & Theme */}
      <div className='absolute top-5 inset-x-5 sm:inset-x-8 flex items-center justify-between z-20'>
        <Link to='/' className='transition-transform hover:scale-105'>
          <GreenScanLogo size='sm' />
        </Link>
        <div className='flex items-center gap-2'>
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </div>

      {/* Single Clean Centered Registration Card */}
      <div className='w-full max-w-xl bg-card border border-border/70 rounded-[2.25rem] shadow-[0_24px_70px_rgba(0,0,0,0.08)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.5)] p-6 sm:p-8 lg:p-10 relative z-10 mt-14 sm:mt-10'>
        <div className='w-full mx-auto flex flex-col justify-center'>
          {/* Interactive Circular Store Logo Avatar Picker */}
          <div className='mb-4 flex flex-col items-center gap-2'>
            <input
              ref={fileInputRef}
              type='file'
              accept='image/*'
              onChange={handleLogoChange}
              className='hidden'
              aria-label={t.uploadLogo}
            />

            <div className='relative group'>
              <button
                type='button'
                onClick={() => fileInputRef.current?.click()}
                className='relative size-22 sm:size-24 rounded-full border-2 border-dashed border-border hover:border-[#00D632] bg-muted/50 dark:bg-muted/25 flex items-center justify-center overflow-hidden transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer shadow-xs'
                title={storeLogo ? t.changeLogo : t.uploadLogo}
              >
                {storeLogo ? (
                  <>
                    <img
                      src={storeLogo}
                      alt='Store logo'
                      className='size-full object-cover'
                    />
                    <div className='absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center'>
                      <Camera className='size-5 text-white' />
                    </div>
                  </>
                ) : (
                  <div className='flex flex-col items-center justify-center gap-1 text-muted-foreground group-hover:text-foreground transition-colors'>
                    <Store className='size-7 stroke-[1.75]' />
                  </div>
                )}
              </button>

              {/* Bottom Camera Badge */}
              <button
                type='button'
                onClick={() => fileInputRef.current?.click()}
                className='absolute -bottom-0.5 end-0 size-7 rounded-full bg-[#111111] dark:bg-[#00D632] text-[#00D632] dark:text-[#051207] border-2 border-card flex items-center justify-center shadow-sm hover:scale-110 transition-transform cursor-pointer'
                aria-label={storeLogo ? t.changeLogo : t.uploadLogo}
              >
                <Camera className='size-3.5' />
              </button>

              {/* Remove Logo Button (when uploaded) */}
              {storeLogo && (
                <button
                  type='button'
                  onClick={() => setStoreLogo('')}
                  className='absolute -top-0.5 start-0 size-6 rounded-full bg-neutral-900/90 hover:bg-red-600 text-white border-2 border-card flex items-center justify-center shadow-sm transition-colors cursor-pointer'
                  aria-label='Remove logo'
                >
                  <X className='size-3' />
                </button>
              )}
            </div>

            <button
              type='button'
              onClick={() => fileInputRef.current?.click()}
              className='text-[11px] font-semibold text-muted-foreground hover:text-[#00a827] dark:hover:text-[#00D632] transition-colors cursor-pointer'
            >
              {storeLogo ? t.changeLogo : t.uploadLogo}
            </button>
          </div>

          <h1 className='text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground text-center'>
            {t.title}
          </h1>
          <p className='text-xs sm:text-[13px] text-muted-foreground text-center mt-1.5 max-w-md mx-auto leading-relaxed'>
            {t.subPrefix} <span className='font-bold text-foreground'>Green Scan</span> {t.subSuffix}
          </p>

          <div className='mt-6'>
            <SignUpForm storeLogo={storeLogo} />
          </div>

          <p className='text-center text-xs text-muted-foreground mt-5'>
            {t.haveAccount}{' '}
            <Link
              to='/sign-in'
              className='font-bold text-foreground underline underline-offset-4 hover:text-[#00a827] dark:hover:text-[#00D632] transition-colors'
            >
              {t.login}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
