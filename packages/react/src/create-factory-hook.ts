import type { Disposable } from './dispose-resource'
import { useCallback, useEffect, useRef, useState } from 'react'
import { disposeResource } from './dispose-resource'

export interface UseFactoryReturn<T, A extends unknown[]> {
  instance: T | null
  loading: boolean
  error: Error | null
  load: (...args: A) => Promise<T>
  reset: () => void
}

function releaseDiscarded<T>(discarded: Set<T>, current: T | null): void {
  const batch = [...discarded]
  discarded.clear()
  for (const resource of batch) {
    if (resource != null && resource !== current)
      disposeResource(resource as Disposable, 'reset')
  }
}

export function createFactoryHook<T, A extends unknown[]>(
  factory: (...args: A) => Promise<T>,
) {
  return function useFactory(): UseFactoryReturn<T, A> {
    const [instance, setInstance] = useState<T | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<Error | null>(null)
    const pending = useRef<Promise<T> | null>(null)
    const created = useRef<T | null>(null)
    const discarded = useRef(new Set<T>())
    const mounted = useRef(true)
    useEffect(() => {
      mounted.current = true
      return () => {
        mounted.current = false
      }
    }, [])

    const load = useCallback((...args: A): Promise<T> => {
      if (created.current !== null)
        return Promise.resolve(created.current)
      if (pending.current)
        return pending.current
      if (mounted.current) {
        setLoading(true)
        setError(null)
      }
      // Invoke during the gesture, and normalize a synchronous factory throw.
      const request: Promise<T> = new Promise<T>(resolve => resolve(factory(...args)))
        .then((c) => {
          if (pending.current !== request) {
            // An overlapping replacement can resolve to the same object.
            // Its identity is known only after the current load settles.
            discarded.current.add(c)
            if (!pending.current)
              releaseDiscarded(discarded.current, created.current)
            throw new DOMException('Load was reset', 'AbortError')
          }
          created.current = c
          if (mounted.current)
            setInstance(() => c)
          return c
        })
        .catch((e) => {
          const err = e instanceof Error ? e : new Error(String(e))
          if (pending.current === request && mounted.current)
            setError(err)
          throw err
        })
        .finally(() => {
          if (pending.current === request) {
            pending.current = null
            releaseDiscarded(discarded.current, created.current)
            if (mounted.current)
              setLoading(false)
          }
        })
      pending.current = request
      return request
    }, [])

    const reset = useCallback((): void => {
      const outgoing = created.current
      pending.current = null
      releaseDiscarded(discarded.current, outgoing)
      created.current = null
      if (mounted.current) {
        setInstance(null)
        setError(null)
        setLoading(false)
      }
      if (outgoing != null)
        disposeResource(outgoing as Disposable, 'reset')
    }, [])

    return { instance, loading, error, load, reset }
  }
}
