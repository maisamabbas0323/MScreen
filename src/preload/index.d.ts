import type { MScreenApi } from '../shared/ipc'

declare global {
  interface Window {
    mscreen: MScreenApi
  }
}

export {}
