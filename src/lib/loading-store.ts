import { create } from 'zustand'

interface GlobalLoadingState {
  activeRequests: number
  activeMutations: number
  startRequest: (isMutation?: boolean) => void
  endRequest: (isMutation?: boolean) => void
}

export const useGlobalLoadingStore = create<GlobalLoadingState>((set) => ({
  activeRequests: 0,
  activeMutations: 0,
  startRequest: (isMutation = false) =>
    set((s) => ({
      activeRequests: s.activeRequests + 1,
      activeMutations: isMutation ? s.activeMutations + 1 : s.activeMutations,
    })),
  endRequest: (isMutation = false) =>
    set((s) => ({
      activeRequests: Math.max(0, s.activeRequests - 1),
      activeMutations: isMutation ? Math.max(0, s.activeMutations - 1) : s.activeMutations,
    })),
}))
