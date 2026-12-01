import { z } from 'zod'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { SignIn } from '@/features/auth/sign-in'
import { getLockedPosMerchantId } from '@/lib/pos-lock'

const searchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/(auth)/sign-in')({
  beforeLoad: () => {
    const lockedMerchantId = getLockedPosMerchantId()
    if (lockedMerchantId) {
      throw redirect({
        to: '/pos',
        search: { merchantId: lockedMerchantId },
      })
    }
  },
  component: SignIn,
  validateSearch: searchSchema,
})
