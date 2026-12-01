import { type QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, redirect } from '@tanstack/react-router'
import { Toaster } from '@/components/ui/sonner'
import { NavigationProgress } from '@/components/navigation-progress'
import { GlobalLoadingBar } from '@/components/global-loading-bar'
import { GeneralError } from '@/features/errors/general-error'
import { NotFoundError } from '@/features/errors/not-found-error'
import { getLockedPosMerchantId } from '@/lib/pos-lock'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  beforeLoad: ({ location }) => {
    const lockedMerchantId = getLockedPosMerchantId()
    if (lockedMerchantId && location.pathname !== '/pos') {
      throw redirect({
        to: '/pos',
        search: { merchantId: lockedMerchantId },
        replace: true,
      })
    }
  },
  component: () => {
    return (
      <>
        <NavigationProgress />
        <GlobalLoadingBar />
        <Outlet />
        <Toaster duration={5000} />
      </>
    )
  },
  notFoundComponent: NotFoundError,
  errorComponent: GeneralError,
})
