import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { getLockedPosMerchantId } from '@/lib/pos-lock'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: ({ location }) => {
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
