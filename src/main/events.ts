type Listener = (payload: unknown) => void

/**
 * Tiny typed event bus for the main process. Keeps modules (recorder,
 * tray, windows, ipc) decoupled without pulling in an event emitter
 * dependency.
 */
export const recorderEvents = createBus<{
  'recording-state': { recording: boolean; paused: boolean }
  progress: number
  'recorder-error': string
}>()

export function createBus<Events extends Record<string, unknown>>() {
  const listeners = new Map<keyof Events, Listener[]>()

  return {
    on<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void): () => void {
      const set = listeners.get(event) ?? []
      set.push(listener as Listener)
      listeners.set(event, set)
      return () => {
        const current = listeners.get(event) ?? []
        listeners.set(
          event,
          current.filter((entry) => entry !== (listener as Listener))
        )
      }
    },
    emit<K extends keyof Events>(event: K, payload: Events[K]): void {
      for (const listener of listeners.get(event) ?? []) {
        listener(payload)
      }
    }
  }
}
