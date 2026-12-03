import * as React from 'react'
import { Outlet } from '@tanstack/react-router'
import { getCookie } from '@/lib/cookies'
import { cn } from '@/lib/utils'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { Footer } from '@/components/layout/footer'
import { SkipToMain } from '@/components/skip-to-main'
import { FloatingAiButton } from '@/components/floating-ai-button'
import { BilingualAutoTranslator } from '@/components/bilingual-auto-translator'
import { DemoModeBanner } from '@/components/layout/demo-mode-banner'
import { useSaaSStore } from '@/lib/saas-store'
import { useAuthStore } from '@/stores/auth-store'
import { api } from '@/lib/api-client'
import { isLocalDemoActive } from '@/lib/local-demo-sandbox'

function getJwtPayload(token: string | null): { id?: string; role?: string } | null {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

type AuthenticatedLayoutProps = {
  children?: React.ReactNode
}

export function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const defaultOpen = getCookie('sidebar_state') !== 'false'

  React.useEffect(() => {
    // Self-heal stale localStorage JWT if it belongs to a different user/role than active session
    const syncAuthToken = async () => {
      // Local 24-hour Demo Sandbox uses its own local-demo-token (skip backend JWT validation)
      if (isLocalDemoActive()) return

      const authUser = useAuthStore.getState().auth.user
      if (authUser) {
        const storedToken = localStorage.getItem('saas_auth_token')
        const payload = getJwtPayload(storedToken)
        const expectedRole = authUser.role?.[0]
        const tokenMismatch =
          !payload ||
          (expectedRole && payload.role !== expectedRole) ||
          (authUser.accountNo && payload.id && payload.id !== authUser.accountNo)

        if (tokenMismatch) {
          localStorage.removeItem('saas_auth_token')
          if (authUser.accountNo) {
            try {
              const res = await api.auth.switchDemoUser(authUser.accountNo)
              if (res?.token) {
                localStorage.setItem('saas_auth_token', res.token)
              }
            } catch {
              // For Super Admin, backend dev fallback attaches Super Admin when no stale token is sent
            }
          }
        }
      }
    }

    syncAuthToken().then(() => {
      // Initial sync with backend database and active user session
      useSaaSStore.getState().fetchFromBackend().then(() => {
        const authUser = useAuthStore.getState().auth.user
        const storeState = useSaaSStore.getState()
        if (authUser) {
          if (authUser.role?.includes('SUPER_ADMIN')) {
            if (storeState.currentUser.role !== 'SUPER_ADMIN') {
              storeState.switchUser('SUPER_ADMIN')
            }
          } else if (authUser.accountNo && storeState.currentUser.id !== authUser.accountNo) {
            storeState.switchUser(authUser.accountNo)
          }
        }
      })
    })
  }, [])
  return (
    <SearchProvider>
      <LayoutProvider>
        <SidebarProvider defaultOpen={defaultOpen}>
          <SkipToMain />
          <AppSidebar />
          <SidebarInset
            className={cn(
              // Set content container, so we can use container queries
              '@container/content',

              // If layout is fixed, set the height
              // to 100svh to prevent overflow
              'has-data-[layout=fixed]:h-svh',

              // If layout is fixed and sidebar is inset,
              // set the height to 100svh - spacing (total margins) to prevent overflow
              'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
            )}
          >
            <div className='flex min-h-0 flex-1 flex-col h-full'>
              <DemoModeBanner />
              {children ?? <Outlet />}
            </div>
            <Footer />
          </SidebarInset>
          <FloatingAiButton />
          <BilingualAutoTranslator />
        </SidebarProvider>
      </LayoutProvider>
    </SearchProvider>
  )
}
