import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createFactoryHook } from './create-factory-hook'

describe('createFactoryHook', () => {
  it('load() resolves and sets instance (re-render observable)', async () => {
    const factory = vi.fn(async (name: string) => ({ id: name }))
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    let created: { id: string } | undefined
    await act(async () => {
      created = await result.current.load('a')
    })

    expect(created).toEqual({ id: 'a' })
    expect(result.current.instance).toEqual({ id: 'a' })
  })

  it('concurrent load() calls during flight share ONE factory invocation', async () => {
    let resolveFactory!: (value: { id: string }) => void
    const factory = vi.fn(() => new Promise<{ id: string }>((resolve) => {
      resolveFactory = resolve
    }))
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    let p1!: Promise<{ id: string }>
    let p2!: Promise<{ id: string }>
    act(() => {
      p1 = result.current.load()
      p2 = result.current.load()
    })

    expect(factory).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveFactory({ id: 'shared' })
      await Promise.all([p1, p2])
    })

    const [r1, r2] = await Promise.all([p1, p2])

    expect(r1).toBe(r2)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('repeat load() after resolution still invokes factory once, resolves cached instance (StrictMode idempotence)', async () => {
    const factory = vi.fn(async () => ({ id: 'once' }))
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    let first: { id: string } | undefined
    await act(async () => {
      first = await result.current.load()
    })

    let second: { id: string } | undefined
    await act(async () => {
      second = await result.current.load()
    })

    expect(first).toBe(second)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('factory rejection sets error to an Error instance, promise rethrows, loading false after; later load() retries', async () => {
    const failure = new Error('boom')
    const factory = vi.fn()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({ id: 'recovered' })
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    await act(async () => {
      await expect(result.current.load()).rejects.toThrow('boom')
    })

    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error?.message).toBe('boom')
    expect(result.current.loading).toBe(false)
    expect(result.current.instance).toBeNull()

    let retried: { id: string } | undefined
    await act(async () => {
      retried = await result.current.load()
    })

    expect(retried).toEqual({ id: 'recovered' })
    expect(result.current.error).toBeNull()
    expect(factory).toHaveBeenCalledTimes(2)
  })

  it('loading transitions false -> true -> false around a deferred factory', async () => {
    let resolveFactory!: () => void
    const factory = vi.fn(() => new Promise<{ id: string }>((resolve) => {
      resolveFactory = () => resolve({ id: 'x' })
    }))
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    expect(result.current.loading).toBe(false)

    let pending!: Promise<{ id: string }>
    act(() => {
      pending = result.current.load()
    })

    expect(result.current.loading).toBe(true)

    await act(async () => {
      resolveFactory()
      await pending
    })

    expect(result.current.loading).toBe(false)
  })

  it('reset() nulls instance so a subsequent load() re-invokes the factory', async () => {
    const factory = vi.fn(async (name: string) => ({ id: name }))
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    let first: { id: string } | undefined
    await act(async () => {
      first = await result.current.load('a')
    })
    expect(result.current.instance).toEqual({ id: 'a' })

    act(() => {
      result.current.reset()
    })

    expect(result.current.instance).toBeNull()

    let second: { id: string } | undefined
    await act(async () => {
      second = await result.current.load('b')
    })

    expect(factory).toHaveBeenCalledTimes(2)
    expect(second).toEqual({ id: 'b' })
    expect(second).not.toBe(first)
    expect(result.current.instance).toEqual({ id: 'b' })
  })

  it('disposes a late success after reset without replacing the next instance', async () => {
    const old = { stop: vi.fn(), dispose: vi.fn() }
    const replacement = { stop: vi.fn(), dispose: vi.fn() }
    let resolveOld!: (value: typeof old) => void
    const factory = vi.fn()
      .mockImplementationOnce(() => new Promise<typeof old>((resolve) => { resolveOld = resolve }))
      .mockResolvedValueOnce(replacement)
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    let abandoned!: Promise<unknown>
    act(() => {
      abandoned = result.current.load()
    })
    act(() => {
      result.current.reset()
    })
    expect(result.current.loading).toBe(false)

    await act(async () => {
      await result.current.load()
    })
    await act(async () => {
      resolveOld(old)
      await expect(abandoned).rejects.toMatchObject({ name: 'AbortError' })
    })

    expect(old.stop).toHaveBeenCalledOnce()
    expect(old.dispose).toHaveBeenCalledOnce()
    expect(replacement.dispose).not.toHaveBeenCalled()
    expect(result.current.instance).toBe(replacement)
    expect(result.current.error).toBeNull()
  })

  it('exposes a synchronous factory failure and allows retry', async () => {
    const factory = vi.fn<() => Promise<string>>()
      .mockImplementationOnce(() => {
        throw new Error('bad options')
      })
      .mockResolvedValueOnce('ok')
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    await act(async () => {
      await expect(result.current.load()).rejects.toThrow('bad options')
    })
    expect(result.current.loading).toBe(false)
    expect(result.current.error?.message).toBe('bad options')
    await act(async () => {
      await result.current.load()
    })
    expect(result.current.instance).toBe('ok')
  })

  it('keeps a shared instance returned by the replacement factory', async () => {
    const shared = { dispose: vi.fn() }
    let resolveOld!: (value: typeof shared) => void
    const factory = vi.fn()
      .mockImplementationOnce(() => new Promise<typeof shared>((resolve) => { resolveOld = resolve }))
      .mockResolvedValueOnce(shared)
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())
    let old!: Promise<unknown>
    await act(async () => {
      old = result.current.load()
      result.current.reset()
      await result.current.load()
      resolveOld(shared)
      await expect(old).rejects.toMatchObject({ name: 'AbortError' })
    })
    expect(result.current.instance).toBe(shared)
    expect(shared.dispose).not.toHaveBeenCalled()
  })

  it('protects a shared result when the reset load finishes before its replacement', async () => {
    const shared = { dispose: vi.fn() }
    const completions: ((value: typeof shared) => void)[] = []
    const useFactory = createFactoryHook(() => new Promise<typeof shared>((resolve) => {
      completions.push(resolve)
    }))
    const { result } = renderHook(useFactory)
    await act(async () => {
      const first = result.current.load()
      result.current.reset()
      const next = result.current.load()
      completions[0](shared)
      await expect(first).rejects.toMatchObject({ name: 'AbortError' })
      completions[1](shared)
      await next
    })
    expect(result.current.instance).toBe(shared)
    expect(shared.dispose).not.toHaveBeenCalled()
    act(() => result.current.reset())
    expect(shared.dispose).toHaveBeenCalledOnce()
  })

  it('ignores a late failure while the replacement load is pending', async () => {
    let rejectOld!: (reason: Error) => void
    let resolveNext!: (value: string) => void
    const factory = vi.fn()
      .mockImplementationOnce(() => new Promise<string>((_, reject) => { rejectOld = reject }))
      .mockImplementationOnce(() => new Promise<string>((resolve) => { resolveNext = resolve }))
    const useFactory = createFactoryHook(factory)
    const { result } = renderHook(() => useFactory())

    let abandoned!: Promise<unknown>
    let next!: Promise<unknown>
    act(() => {
      abandoned = result.current.load()
      result.current.reset()
      next = result.current.load()
    })
    await act(async () => {
      rejectOld(new Error('old failure'))
      await expect(abandoned).rejects.toThrow('old failure')
    })
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(true)
    expect(result.current.load()).toBe(next)
    await act(async () => {
      resolveNext('replacement')
      await next
    })
    expect(result.current.instance).toBe('replacement')
    expect(result.current.loading).toBe(false)
  })

  it('unmount mid-load causes no React setState-on-unmounted warnings and the promise still resolves', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    let resolveFactory!: (value: { id: string }) => void
    const factory = vi.fn(() => new Promise<{ id: string }>((resolve) => {
      resolveFactory = resolve
    }))
    const useFactory = createFactoryHook(factory)
    const { result, unmount } = renderHook(() => useFactory())

    let pending!: Promise<{ id: string }>
    act(() => {
      pending = result.current.load()
    })

    unmount()

    let resolved: { id: string } | undefined
    await act(async () => {
      resolveFactory({ id: 'after-unmount' })
      resolved = await pending
    })

    expect(resolved).toEqual({ id: 'after-unmount' })

    const setStateWarnings = consoleError.mock.calls.filter(([msg]) =>
      typeof msg === 'string' && msg.includes('a test was not wrapped in act'))
    expect(setStateWarnings).toHaveLength(0)

    consoleError.mockRestore()
  })

  describe('reset() disposes the outgoing instance (R17#1)', () => {
    it('calls stop() then dispose() on the outgoing instance', async () => {
      const stop = vi.fn()
      const dispose = vi.fn()
      const factory = vi.fn(async () => ({ stop, dispose }))
      const useFactory = createFactoryHook(factory)
      const { result } = renderHook(() => useFactory())

      await act(async () => {
        await result.current.load()
      })

      act(() => {
        result.current.reset()
      })

      expect(stop).toHaveBeenCalledTimes(1)
      expect(dispose).toHaveBeenCalledTimes(1)
    })

    it('does not throw when the outgoing instance has no stop()/dispose()', async () => {
      const factory = vi.fn(async () => ({ id: 'plain' }))
      const useFactory = createFactoryHook(factory)
      const { result } = renderHook(() => useFactory())

      await act(async () => {
        await result.current.load()
      })

      expect(() => {
        act(() => {
          result.current.reset()
        })
      }).not.toThrow()
    })

    it('does not throw when reset() runs before any load() (nothing to dispose)', () => {
      const factory = vi.fn(async () => ({ id: 'x' }))
      const useFactory = createFactoryHook(factory)
      const { result } = renderHook(() => useFactory())

      expect(() => {
        act(() => {
          result.current.reset()
        })
      }).not.toThrow()
    })

    it('warns but does not throw when stop() or dispose() itself throws', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const stop = vi.fn(() => {
        throw new Error('stop failed')
      })
      const dispose = vi.fn(() => {
        throw new Error('dispose failed')
      })
      const factory = vi.fn(async () => ({ stop, dispose }))
      const useFactory = createFactoryHook(factory)
      const { result } = renderHook(() => useFactory())

      await act(async () => {
        await result.current.load()
      })

      expect(() => {
        act(() => {
          result.current.reset()
        })
      }).not.toThrow()
      expect(stop).toHaveBeenCalledTimes(1)
      expect(dispose).toHaveBeenCalledTimes(1)
      expect(warnSpy).toHaveBeenCalledTimes(2)

      warnSpy.mockRestore()
    })
  })
})
