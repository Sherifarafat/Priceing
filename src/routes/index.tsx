import { createFileRoute, redirect } from '@tanstack/react-router'
import { GreenScanLandingPage } from '@/features/landing'
import { getLockedPosMerchantId } from '@/lib/pos-lock'

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    const lockedMerchantId = getLockedPosMerchantId()
    if (lockedMerchantId) {
      throw redirect({
        to: '/pos',
        search: { merchantId: lockedMerchantId },
      })
    }
  },
  component: GreenScanLandingPage,
})
