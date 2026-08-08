import { create } from 'zustand'

export interface ToastItem {
  id: number
  kind: 'info' | 'success' | 'error'
  text: string
}

interface ToastStore {
  toasts: ToastItem[]
  push: (kind: ToastItem['kind'], text: string) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToasts = create<ToastStore>((set, get) => ({
  toasts: [],
  push: (kind, text) => {
    const id = nextId++
    set({ toasts: [...get().toasts, { id, kind, text }] })
    window.setTimeout(() => get().dismiss(id), 3200)
  },
  dismiss: (id) => {
    set({ toasts: get().toasts.filter((toast) => toast.id !== id) })
  }
}))
