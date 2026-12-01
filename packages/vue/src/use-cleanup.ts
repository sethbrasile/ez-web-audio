import { getCurrentInstance, onUnmounted } from 'vue'

export interface Disposable {
  dispose?: () => void
  stop?: () => void
}

/** @internal */
export function stopAndDispose(resource: Disposable | null, during: string): void {
  for (const method of ['stop', 'dispose'] as const) {
    const report = (e: unknown): void => console.warn(`[ez-web-audio/vue] ${method}() failed during ${during}:`, e)
    try {
      Promise.resolve(resource?.[method]?.()).catch(report)
    }
    catch (e) {
      report(e)
    }
  }
}

export function useCleanup(): { register: <T extends Disposable>(d: T) => T, disposeAll: () => void } {
  let disposables = new Set<Disposable>()
  const disposedOnUnmount = new WeakSet<Disposable>()
  let unmounted = false

  function dispose(d: Disposable): void {
    if (unmounted) {
      if (disposedOnUnmount.has(d))
        return
      disposedOnUnmount.add(d)
    }
    stopAndDispose(d, 'cleanup')
  }

  function register<T extends Disposable>(d: T): T {
    if (unmounted)
      dispose(d)
    else
      disposables.add(d)
    return d
  }

  function disposeAll(): void {
    const batch = disposables
    disposables = new Set()
    for (const d of batch)
      dispose(d)
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      unmounted = true
      disposeAll()
    })
  }

  return { register, disposeAll }
}
