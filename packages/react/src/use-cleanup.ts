import type { Disposable } from './dispose-resource'
import { useCallback, useEffect, useRef } from 'react'
import { disposeResource } from './dispose-resource'

export type { Disposable } from './dispose-resource'

export function useCleanup(): { register: <T extends Disposable>(d: T) => T, disposeAll: () => void } {
  const disposables = useRef(new Set<Disposable>())
  const mounted = useRef(true)
  const disposed = useRef(new WeakSet<Disposable>())

  const register = useCallback(<T extends Disposable>(d: T): T => {
    if (mounted.current) {
      disposed.current.delete(d)
      disposables.current.add(d)
    }
    else if (!disposed.current.has(d)) {
      disposed.current.add(d)
      disposeResource(d, 'cleanup')
    }
    return d
  }, [])

  const disposeAll = useCallback((): void => {
    const current = disposables.current
    disposables.current = new Set()
    for (const d of current) {
      disposed.current.add(d)
      disposeResource(d, 'cleanup')
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      disposeAll()
    }
  }, [disposeAll])

  return { register, disposeAll }
}
