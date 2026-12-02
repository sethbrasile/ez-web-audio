import type { Ref, ShallowRef } from 'vue'
import type { Disposable } from './use-cleanup'
import { ref, shallowRef } from 'vue'
import { stopAndDispose } from './use-cleanup'

export interface UseFactoryReturn<T, A extends unknown[]> {
  instance: ShallowRef<T | null>
  loading: Ref<boolean>
  error: Ref<Error | null>
  load: (...args: A) => Promise<T>
  /** Disposes the current instance. A discarded load that later succeeds rejects with AbortError. */
  reset: () => void
}

export function createFactoryComposable<T, A extends unknown[]>(
  factory: (...args: A) => Promise<T>,
): () => UseFactoryReturn<T, A> {
  return function useFactory(): UseFactoryReturn<T, A> {
    const instance = shallowRef<T | null>(null)
    const loading = ref(false)
    const error = ref<Error | null>(null)
    let pending: Promise<T> | null = null
    const discarded = new Set<T>()

    function releaseDiscarded(): void {
      const batch = [...discarded]
      discarded.clear()
      for (const resource of batch) {
        if (resource != null && resource !== instance.value)
          stopAndDispose(resource as Disposable, 'reset()')
      }
    }

    function load(...args: A): Promise<T> {
      if (instance.value !== null)
        return Promise.resolve(instance.value)
      if (pending)
        return pending

      // Invoke in the caller's gesture, including factories that throw before returning a promise.
      const request: Promise<T> = new Promise<T>(resolve => resolve(factory(...args)))
        .then((created) => {
          if (pending !== request) {
            // An overlapping replacement can resolve to the same object.
            // Its identity is known only after the current load settles.
            discarded.add(created)
            if (!pending)
              releaseDiscarded()
            throw new DOMException('The load was reset.', 'AbortError')
          }
          instance.value = created
          return created
        })
        .catch((e) => {
          if (pending === request)
            error.value = e instanceof Error ? e : new Error(String(e))
          throw e
        })
        .finally(() => {
          if (pending === request) {
            pending = null
            releaseDiscarded()
            loading.value = false
          }
        })
      pending = request
      error.value = null
      loading.value = true
      return request
    }

    function reset(): void {
      const outgoing = instance.value
      pending = null
      releaseDiscarded()
      instance.value = null
      error.value = null
      loading.value = false
      stopAndDispose(outgoing as Disposable | null, 'reset()')
    }

    return { instance, loading, error, load, reset }
  }
}
