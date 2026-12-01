import * as React from 'react'
import { Monitor, ExternalLink, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useSaaSStore } from '@/lib/saas-store'
import { useLang } from '@/lib/i18n'
import { getMerchantPosUrl } from '@/lib/pos-lock'

export function PosShortcutButton() {
  const { t } = useLang()
  const { currentUser, merchants } = useSaaSStore()
  const currentMerchant = merchants.find((m) => m.id === currentUser.merchantId)
  const merchantId = currentUser.merchantId || merchants[0]?.id || ''
  const [copied, setCopied] = React.useState(false)

  if (currentUser.role !== 'SUPER_ADMIN' && currentMerchant?.features?.pos === false) {
    return null
  }

  const handleOpenPOS = () => {
    if (!merchantId) {
      toast.error(t('يرجى اختيار متجر أولاً', 'Please select a merchant first'))
      return
    }
    const targetUrl = `/pos?merchantId=${encodeURIComponent(merchantId)}`
    window.open(targetUrl, '_blank', 'noopener,noreferrer')
  }

  const handleCopyPosLink = () => {
    if (!merchantId) return
    const fullUrl = getMerchantPosUrl(merchantId)
    navigator.clipboard.writeText(fullUrl)
    setCopied(true)
    toast.success(
      t(
        'تم نسخ رابط نقطة البيع الخاص بالمتجر! يمكنك فتحه مباشرةً على أي موبايل.',
        'Store POS link copied! Open it directly on any phone.'
      )
    )
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className='inline-flex items-center gap-1'>
      <Button
        size='sm'
        onClick={handleOpenPOS}
        className='h-8.5 gap-2 rounded-xl bg-black text-[#3EEA85] hover:bg-neutral-900 border border-[#3EEA85]/40 font-bold text-xs shadow-xs hover:border-[#3EEA85] transition-all hover:scale-[1.02] cursor-pointer'
      >
        <Monitor className='size-3.5 text-[#3EEA85]' />
        <span className='font-bold'>{t('شاشة الكاشير (POS)', 'POS Terminal')}</span>
        <ExternalLink className='size-3 text-neutral-400' />
      </Button>

      {merchantId && (
        <Button
          type='button'
          size='icon'
          variant='outline'
          onClick={handleCopyPosLink}
          className='size-8.5 rounded-xl border-border/80 cursor-pointer'
          title={t('نسخ رابط نقطة البيع للموبايل', 'Copy standalone POS link for phone')}
        >
          {copied ? (
            <Check className='size-3.5 text-emerald-500' />
          ) : (
            <Copy className='size-3.5 text-muted-foreground' />
          )}
        </Button>
      )}
    </div>
  )
}
