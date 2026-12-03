import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { getLockedPosMerchantId } from '@/lib/pos-lock'
import { clearLocalDemoSession, isLocalDemoExpired } from '@/lib/local-demo-sandbox'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: ({ location }) => {
    if (isLocalDemoExpired()) {
      clearLocalDemoSession()
      throw redirect({
        to: '/sign-up',
      })
    }

    const lockedMerchantId = getLockedPosMerchantId()
    if (lockedMerchantId) {
      throw redirect({
        to: '/pos',
        search: { merchantId: lockedMerchantId },
      })
    }

    const { auth } = useAuthStore.getState()
    if (!auth.user || !auth.accessToken) {
      throw redirect({
        to: '/sign-in',
        search: {
          redirect: location.href,
        },
      })
    }
  },
  component: AuthenticatedLayout,
})
