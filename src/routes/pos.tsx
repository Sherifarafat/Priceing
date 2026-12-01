import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { POSTerminalView } from '@/features/pos'

const posSearchSchema = z.object({
  merchantId: z.string().optional(),
})

export const Route = createFileRoute('/pos')({
  validateSearch: posSearchSchema,
  component: POSTerminalView,
})
