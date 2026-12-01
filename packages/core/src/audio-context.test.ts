import { AudioContext as MockAudioContext } from 'standardized-audio-context-mock'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { _resetAudioContext, getMasterDestination, getOrCreateAudioContext, iosWorkaround, markIosWorkaroundPerformed, muteAll, setGlobalVolume, setMasterDestination, unlockAudioContext } from './audio-context'
import { ValidationError } from './errors'
import { Oscillator } from './oscillator'

function createSuspendedContext(): AudioContext {
  const ctx = new MockAudioContext() as unknown as AudioContext
  Object.defineProperty(ctx, 'state', { get: () => 'suspended', configurable: true })
  return ctx
}

describe('audio-context', () => {
  beforeEach(() => {
    _resetAudioContext()
    vi.stubGlobal('AudioContext', MockAudioContext)
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  describe('getOrCreateAudioContext', () => {
    it('creates an AudioContext on first call', () => {
      const ctx = getOrCreateAudioContext()
      expect(ctx).toBeDefined()
      expect(ctx).toBeInstanceOf(MockAudioContext)
    })

    it('returns the same instance on subsequent calls', () => {
      const first = getOrCreateAudioContext()
      const second = getOrCreateAudioContext()
      expect(first).toBe(second)
    })

    it('creates a new context when previous is closed', () => {
      const first = getOrCreateAudioContext()
      // Mock the state as 'closed'
      Object.defineProperty(first, 'state', {
        get: () => 'closed',
        configurable: true,
      })
      const second = getOrCreateAudioContext()
      expect(second).not.toBe(first)
    })

    it('warns when creating AudioContext after previous one closed (SAFE-07)', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx1 = getOrCreateAudioContext()
      // Simulate closing
      Object.defineProperty(ctx1, 'state', { get: () => 'closed', configurable: true })
      const ctx2 = getOrCreateAudioContext()
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Previous AudioContext was closed'),
      )
      expect(ctx2).not.toBe(ctx1)
      warnSpy.mockRestore()
    })

    it('does not warn on first AudioContext creation (SAFE-07)', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      // Fresh state — no previous context
      _resetAudioContext()
      getOrCreateAudioContext()
      expect(warnSpy).not.toHaveBeenCalled()
      warnSpy.mockRestore()
    })

    it('returns an AudioContext even without prior initAudio()', () => {
      // Fresh state, no initAudio call
      _resetAudioContext()
      const ctx = getOrCreateAudioContext()
      expect(ctx).toBeDefined()
    })
  })

  describe('_resetAudioContext', () => {
    it('causes next getOrCreateAudioContext to create new instance', () => {
      const first = getOrCreateAudioContext()
      _resetAudioContext()
      const second = getOrCreateAudioContext()
      expect(second).not.toBe(first)
    })

    it('resets iosWorkaround.performed to false', () => {
      markIosWorkaroundPerformed()
      expect(iosWorkaround.performed).toBe(true)
      _resetAudioContext()
      expect(iosWorkaround.performed).toBe(false)
    })
  })

  describe('markIosWorkaroundPerformed', () => {
    it('sets iosWorkaround.performed to true', () => {
      expect(iosWorkaround.performed).toBe(false)
      markIosWorkaroundPerformed()
      expect(iosWorkaround.performed).toBe(true)
    })
  })

  describe('master destination', () => {
    it('defaults to null', () => {
      expect(getMasterDestination()).toBeNull()
    })

    it('set/get round-trips a node', () => {
      const ctx = getOrCreateAudioContext()
      const node = ctx.createGain()
      setMasterDestination(node as unknown as AudioNode)
      expect(getMasterDestination()).toBe(node)
    })

    it('routes an explicit context to its own destination while the shared context uses its master', () => {
      const shared = getOrCreateAudioContext()
      const master = shared.createGain()
      setMasterDestination(master)
      const other = new MockAudioContext() as unknown as AudioContext
      for (const ctx of [shared, other]) {
        const pan = ctx.createStereoPanner()
        const connect = vi.spyOn(pan, 'connect')
        vi.spyOn(ctx, 'createStereoPanner').mockReturnValue(pan)
        const osc = new Oscillator(ctx)
        expect(connect).toHaveBeenCalledWith(ctx === shared ? master : other.destination)
        osc.dispose()
      }
      expect(getMasterDestination()).toBe(master)
    })

    it('drops a custom destination owned by a closed context', () => {
      const shared = getOrCreateAudioContext()
      setMasterDestination(shared.createGain())
      Object.defineProperty(shared, 'state', { value: 'closed' })
      getOrCreateAudioContext()
      expect(getMasterDestination()).toBeNull()
    })

    it('clears back to null', () => {
      const ctx = getOrCreateAudioContext()
      setMasterDestination(ctx.createGain() as unknown as AudioNode)
      setMasterDestination(null)
      expect(getMasterDestination()).toBeNull()
    })

    it('_resetAudioContext clears the master destination', () => {
      const ctx = getOrCreateAudioContext()
      setMasterDestination(ctx.createGain() as unknown as AudioNode)
      _resetAudioContext()
      expect(getMasterDestination()).toBeNull()
    })
  })

  describe('setGlobalVolume / muteAll (R2#7)', () => {
    it('setGlobalVolume lazily installs a managed GainNode as the master destination', () => {
      expect(getMasterDestination()).toBeNull()
      setGlobalVolume(0.5)
      const dest = getMasterDestination()
      expect(dest).not.toBeNull()
      expect((dest as unknown as GainNode).gain.value).toBe(0.5)
    })

    it('reuses the same managed GainNode across multiple setGlobalVolume calls', () => {
      setGlobalVolume(0.5)
      const first = getMasterDestination()
      setGlobalVolume(0.8)
      const second = getMasterDestination()
      expect(second).toBe(first)
      expect((second as unknown as GainNode).gain.value).toBe(0.8)
    })

    it('throws ValidationError for negative volume, same rule as changeGainTo', () => {
      expect(() => setGlobalVolume(-0.5)).toThrow(ValidationError)
      expect(() => setGlobalVolume(-0.5)).toThrow('Gain must be >= 0. Received: -0.5')
    })

    it('warns for volume > 1', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      setGlobalVolume(1.5)
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('exceeds 1.0'))
      warnSpy.mockRestore()
    })

    it('muteAll(true) zeroes the managed gain and muteAll(false) restores the last volume', () => {
      setGlobalVolume(0.7)
      muteAll(true)
      const dest = getMasterDestination() as unknown as GainNode
      expect(dest.gain.value).toBe(0)
      muteAll(false)
      expect(dest.gain.value).toBe(0.7)
    })

    it('muteAll lazily installs the managed GainNode even if setGlobalVolume was never called', () => {
      expect(getMasterDestination()).toBeNull()
      muteAll(true)
      expect(getMasterDestination()).not.toBeNull()
      expect((getMasterDestination() as unknown as GainNode).gain.value).toBe(0)
    })

    it('recreates an active managed bus with volume and mute preserved when the shared context closes', () => {
      const shared = getOrCreateAudioContext()
      setGlobalVolume(0.35)
      muteAll(true)
      Object.defineProperty(shared, 'state', { value: 'closed' })

      const next = getOrCreateAudioContext()
      const gain = getMasterDestination() as GainNode
      expect(gain.context).toBe(next)
      expect(gain.gain.value).toBe(0)
      muteAll(false)
      expect(gain.gain.value).toBe(0.35)
    })

    it('keeps a cleared managed route cleared across shared-context replacement', () => {
      const shared = getOrCreateAudioContext()
      muteAll(true)
      setMasterDestination(null)
      Object.defineProperty(shared, 'state', { value: 'closed' })

      muteAll(false)
      expect(getMasterDestination()).toBeNull()
    })

    it('detects a closed context even when the next call is a managed volume update', () => {
      const shared = getOrCreateAudioContext()
      setGlobalVolume(0.25)
      Object.defineProperty(shared, 'state', { value: 'closed' })

      setGlobalVolume(0.75)
      const gain = getMasterDestination() as GainNode
      expect(gain.context).toBe(getOrCreateAudioContext())
      expect(gain.gain.value).toBe(0.75)
    })

    it('_resetAudioContext clears the managed gain so a later call recreates it', () => {
      setGlobalVolume(0.5)
      const first = getMasterDestination()
      _resetAudioContext()
      expect(getMasterDestination()).toBeNull()
      setGlobalVolume(0.5)
      expect(getMasterDestination()).not.toBe(first)
    })
  })

  describe('unlockAudioContext (R14#3)', () => {
    afterEach(() => {
      // Restore document.body.addEventListener/removeEventListener spies so
      // each test's call counts aren't inflated by wrapping a prior test's
      // un-restored spy (vi.spyOn stacks by default).
      vi.restoreAllMocks()
    })

    it('returns immediately without registering listeners when the context is not suspended', async () => {
      const ctx = new MockAudioContext() as unknown as AudioContext
      Object.defineProperty(ctx, 'state', { get: () => 'running', configurable: true })
      const addSpy = vi.spyOn(document.body, 'addEventListener')
      const resumeSpy = vi.spyOn(ctx, 'resume')

      await unlockAudioContext(ctx)

      expect(addSpy).not.toHaveBeenCalled()
      expect(resumeSpy).not.toHaveBeenCalled()
    })

    it('registers touchstart/touchend/mousedown/keydown listeners on document.body when suspended', async () => {
      const ctx = createSuspendedContext()
      const addSpy = vi.spyOn(document.body, 'addEventListener')

      await unlockAudioContext(ctx)

      expect(addSpy).toHaveBeenCalledWith('touchstart', expect.any(Function), false)
      expect(addSpy).toHaveBeenCalledWith('touchend', expect.any(Function), false)
      expect(addSpy).toHaveBeenCalledWith('mousedown', expect.any(Function), false)
      expect(addSpy).toHaveBeenCalledWith('keydown', expect.any(Function), false)
    })

    it('removes listeners after a direct resume and allows a later suspension to unlock', async () => {
      const ctx = createSuspendedContext()
      const resume = vi.spyOn(ctx, 'resume').mockResolvedValue(undefined)
      const remove = vi.spyOn(document.body, 'removeEventListener')
      await unlockAudioContext(ctx)
      expect(remove).toHaveBeenCalledTimes(4)
      document.body.dispatchEvent(new Event('mousedown'))
      expect(resume).toHaveBeenCalledTimes(1)
      // This mock remains suspended, simulating a new interruption.
      await unlockAudioContext(ctx)
      expect(resume).toHaveBeenCalledTimes(2)
    })

    it('settles all waiting factories when a gesture resumes a blocked context', async () => {
      const ctx = createSuspendedContext()
      vi.spyOn(ctx, 'resume').mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(undefined)
      const remove = vi.spyOn(document.body, 'removeEventListener')
      const first = unlockAudioContext(ctx)
      const second = unlockAudioContext(ctx)
      document.body.dispatchEvent(new Event('mousedown'))
      await Promise.all([first, second])
      expect(remove).toHaveBeenCalledTimes(4)
    })

    it.each(['direct', 'gesture'])('can retry a failed %s resume', async (kind) => {
      const ctx = createSuspendedContext()
      const resume = vi.spyOn(ctx, 'resume')
      if (kind === 'gesture')
        resume.mockReturnValueOnce(new Promise(() => {}))
      resume.mockRejectedValueOnce(new Error('resume failed')).mockResolvedValue(undefined)
      const remove = vi.spyOn(document.body, 'removeEventListener')
      const result = expect(unlockAudioContext(ctx)).rejects.toThrow('resume failed')
      if (kind === 'gesture')
        document.body.dispatchEvent(new Event('mousedown'))
      await result
      expect(remove).toHaveBeenCalledTimes(4)
      await expect(unlockAudioContext(ctx)).resolves.toBeUndefined()
    })

    it('concurrent calls for the same suspended context share one promise and register listeners once', async () => {
      const ctx = createSuspendedContext()
      const addSpy = vi.spyOn(document.body, 'addEventListener')

      const first = unlockAudioContext(ctx)
      const second = unlockAudioContext(ctx)

      // Only the first call's synchronous body registers listeners — the
      // second call finds the pending entry and returns it directly.
      expect(addSpy).toHaveBeenCalledTimes(4)

      await expect(first).resolves.toBeUndefined()
      await expect(second).resolves.toBeUndefined()
    })
  })
})
