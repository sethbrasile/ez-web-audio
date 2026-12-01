import { describe, expect, it, vi } from 'vitest'
import { createFactoryComposable } from './create-factory-composable'
import { mount } from './test-utils'

describe('createFactoryComposable', () => {
  it('load() resolves and sets instance.value', async () => {
    const factory = vi.fn(async (name: string) => ({ id: name }))
    const useFactory = createFactoryComposable(factory)

    const { result, unmount } = mount(() => useFactory())

    const created = await result.load('a')

    expect(created).toEqual({ id: 'a' })
    expect(result.instance.value).toEqual({ id: 'a' })

    unmount()
  })

  it('concurrent load() calls during flight share ONE factory invocation', async () => {
    let resolveFactory!: (value: { id: string }) => void
    const factory = vi.fn(() => new Promise<{ id: string }>((resolve) => {
      resolveFactory = resolve
    }))
    const useFactory = createFactoryComposable(factory)
    const { result } = mount(() => useFactory())

    const p1 = result.load()
    const p2 = result.load()

    expect(factory).toHaveBeenCalledTimes(1)

    resolveFactory({ id: 'shared' })

    const [r1, r2] = await Promise.all([p1, p2])

    expect(r1).toBe(r2)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('load() after success returns existing instance without re-invoking factory', async () => {
    const factory = vi.fn(async () => ({ id: 'once' }))
    const useFactory = createFactoryComposable(factory)
    const { result } = mount(() => useFactory())

    const first = await result.load()
    const second = await result.load()

    expect(first).toBe(second)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('rejection sets error.value, loading false, rethrows; later load() retries', async () => {
    const failure = new Error('boom')
    const factory = vi.fn()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({ id: 'recovered' })
    const useFactory = createFactoryComposable(factory)
    const { result } = mount(() => useFactory())

    await expect(result.load()).rejects.toThrow('boom')

    expect(result.error.value).toBeInstanceOf(Error)
    expect(result.error.value?.message).toBe('boom')
    expect(result.loading.value).toBe(false)
    expect(result.instance.value).toBeNull()

    const retried = await result.load()

    expect(retried).toEqual({ id: 'recovered' })
    expect(result.error.value).toBeNull()
    expect(factory).toHaveBeenCalledTimes(2)
  })

  it('can retry after a factory throws before returning a promise', async () => {
    const failure = new Error('invalid input')
    const factory = vi.fn()
      .mockImplementationOnce(() => { throw failure })
      .mockResolvedValueOnce({ id: 'recovered' })
    const { result } = mount(createFactoryComposable(factory))

    await expect(result.load()).rejects.toBe(failure)
    expect(result.loading.value).toBe(false)
    expect(result.error.value).toBe(failure)
    await expect(result.load()).resolves.toEqual({ id: 'recovered' })
    expect(result.error.value).toBeNull()
  })

  it('loading is true during flight and false after settle', async () => {
    let resolveFactory!: () => void
    const factory = vi.fn(() => new Promise<{ id: string }>((resolve) => {
      resolveFactory = () => resolve({ id: 'x' })
    }))
    const useFactory = createFactoryComposable(factory)
    const { result } = mount(() => useFactory())

    expect(result.loading.value).toBe(false)

    const pending = result.load()

    expect(result.loading.value).toBe(true)

    resolveFactory()
    await pending

    expect(result.loading.value).toBe(false)
  })

  it('factory is NOT invoked before load() is called (SSR safety)', () => {
    const factory = vi.fn(async () => ({ id: 'x' }))
    const useFactory = createFactoryComposable(factory)

    mount(() => useFactory())

    expect(factory).not.toHaveBeenCalled()
  })

  it('reset() nulls instance.value so a subsequent load() re-invokes the factory', async () => {
    const factory = vi.fn(async (name: string) => ({ id: name }))
    const useFactory = createFactoryComposable(factory)
    const { result } = mount(() => useFactory())

    const first = await result.load('a')
    expect(result.instance.value).toEqual({ id: 'a' })

    result.reset()

    expect(result.instance.value).toBeNull()

    const second = await result.load('b')

    expect(factory).toHaveBeenCalledTimes(2)
    expect(second).toEqual({ id: 'b' })
    expect(second).not.toBe(first)
    expect(result.instance.value).toEqual({ id: 'b' })
  })

  it('retains a shared result when an abandoned load finishes before its replacement', async () => {
    const shared = { dispose: vi.fn() }
    const completions: ((value: typeof shared) => void)[] = []
    const useFactory = createFactoryComposable(() => new Promise<typeof shared>((resolve) => {
      completions.push(resolve)
    }))
    const { result } = mount(useFactory)
    const first = result.load()
    result.reset()
    const next = result.load()
    completions[0](shared)
    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    completions[1](shared)
    await next
    expect(result.instance.value).toBe(shared)
    expect(shared.dispose).not.toHaveBeenCalled()
    result.reset()
    expect(shared.dispose).toHaveBeenCalledOnce()
  })

  it('disposes an abandoned result without replacing a newer instance', async () => {
    const obsolete = { stop: vi.fn(), dispose: vi.fn() }
    const current = { stop: vi.fn(), dispose: vi.fn() }
    let finishOldLoad!: (value: typeof obsolete) => void
    const factory = vi.fn()
      .mockImplementationOnce(() => new Promise<typeof obsolete>((resolve) => { finishOldLoad = resolve }))
      .mockResolvedValueOnce(current)
    const { result } = mount(createFactoryComposable(factory))

    const first = result.load()
    result.reset()
    expect(result.loading.value).toBe(false)
    await result.load()
    finishOldLoad(obsolete)

    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    expect(obsolete.stop).toHaveBeenCalledTimes(1)
    expect(obsolete.dispose).toHaveBeenCalledTimes(1)
    expect(result.instance.value).toBe(current)
    expect(result.error.value).toBeNull()
    expect(current.dispose).not.toHaveBeenCalled()
  })

  it('keeps a replacement load in flight when an abandoned attempt fails', async () => {
    let failOldLoad!: (error: Error) => void
    let finishNewLoad!: (value: string) => void
    const factory = vi.fn()
      .mockImplementationOnce(() => new Promise<string>((_, reject) => { failOldLoad = reject }))
      .mockImplementationOnce(() => new Promise<string>((resolve) => { finishNewLoad = resolve }))
    const { result } = mount(createFactoryComposable(factory))

    const first = result.load()
    result.reset()
    const second = result.load()
    const failure = new Error('first request failed')
    failOldLoad(failure)

    await expect(first).rejects.toBe(failure)
    expect(result.error.value).toBeNull()
    expect(result.loading.value).toBe(true)
    expect(result.load()).toBe(second)

    finishNewLoad('second')
    expect(await second).toBe('second')
    expect(result.loading.value).toBe(false)
    expect(factory).toHaveBeenCalledTimes(2)
  })

  describe('reset() disposes the outgoing instance (R17#1)', () => {
    it('calls stop() then dispose() on the outgoing instance', async () => {
      const stop = vi.fn()
      const dispose = vi.fn()
      const factory = vi.fn(async () => ({ stop, dispose }))
      const useFactory = createFactoryComposable(factory)
      const { result } = mount(() => useFactory())

      await result.load()
      result.reset()

      expect(stop).toHaveBeenCalledTimes(1)
      expect(dispose).toHaveBeenCalledTimes(1)
    })

    it('does not throw when the outgoing instance has no stop()/dispose()', async () => {
      const factory = vi.fn(async () => ({ id: 'plain' }))
      const useFactory = createFactoryComposable(factory)
      const { result } = mount(() => useFactory())

      await result.load()

      expect(() => result.reset()).not.toThrow()
    })

    it('does not throw when reset() runs before any load() (nothing to dispose)', () => {
      const factory = vi.fn(async () => ({ id: 'x' }))
      const useFactory = createFactoryComposable(factory)
      const { result } = mount(() => useFactory())

      expect(() => result.reset()).not.toThrow()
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
      const useFactory = createFactoryComposable(factory)
      const { result } = mount(() => useFactory())

      await result.load()

      expect(() => result.reset()).not.toThrow()
      expect(stop).toHaveBeenCalledTimes(1)
      expect(dispose).toHaveBeenCalledTimes(1)
      expect(warnSpy).toHaveBeenCalledTimes(2)

      warnSpy.mockRestore()
    })
  })
})
