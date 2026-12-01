import { AudioContext as Mock } from 'standardized-audio-context-mock'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Sound } from '@/sound'
import { settle } from './test/helpers'

function createMockContext() {
  return new Mock() as unknown as AudioContext
}

function createSound(context: AudioContext, bufferDuration?: number) {
  const sampleRate = 44100
  const length = bufferDuration ? Math.floor(bufferDuration * sampleRate) : sampleRate
  const audioBuffer = context.createBuffer(1, length, sampleRate)
  return new Sound(context, audioBuffer)
}

describe('event System', () => {
  let audioContext: AudioContext
  let sound: Sound

  beforeEach(() => {
    audioContext = createMockContext()
    sound = createSound(audioContext)
  })

  describe('.on()', () => {
    it('subscribes to single event', async () => {
      const handler = vi.fn()
      sound.on('play', handler)
      sound.play()
      await settle(() => sound.isPlaying)
      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('subscribes to multiple events with array', async () => {
      const handler = vi.fn()
      sound.on(['play', 'stop'], handler)
      sound.play()
      await settle(() => sound.isPlaying)
      sound.stop()
      await settle(() => !sound.isPlaying)
      expect(handler).toHaveBeenCalledTimes(2)
    })

    it('returns this for chaining', () => {
      const result = sound.on('play', () => {})
      expect(result).toBe(sound)
    })

    it('supports chaining multiple .on() calls', async () => {
      const playHandler = vi.fn()
      const stopHandler = vi.fn()
      sound.on('play', playHandler).on('stop', stopHandler)
      sound.play()
      await settle(() => sound.isPlaying)
      sound.stop()
      await settle(() => !sound.isPlaying)
      expect(playHandler).toHaveBeenCalledTimes(1)
      expect(stopHandler).toHaveBeenCalledTimes(1)
    })
  })

  describe('.once()', () => {
    it('fires handler only once', async () => {
      const handler = vi.fn()
      sound.once('play', handler)
      sound.play()
      await settle(() => sound.isPlaying)
      sound.stop()
      await settle(() => !sound.isPlaying)
      // Create new source for second play
      const sound2 = createSound(audioContext)
      sound2.once('play', handler)
      sound2.play()
      await settle(() => sound2.isPlaying)
      // Handler should have been called once per sound
      expect(handler).toHaveBeenCalledTimes(2)
    })

    it('returns this for chaining', () => {
      const result = sound.once('play', () => {})
      expect(result).toBe(sound)
    })
  })

  describe('.off()', () => {
    it('removes specific handler', async () => {
      const handler = vi.fn()
      sound.on('play', handler)
      sound.off('play', handler)
      sound.play()
      await settle(() => sound.isPlaying)
      expect(handler).not.toHaveBeenCalled()
    })

    it('returns this for chaining', () => {
      const handler = vi.fn()
      const result = sound.off('play', handler)
      expect(result).toBe(sound)
    })
  })

  describe('native completion', () => {
    it('a stop scheduled before onset does not emit a natural end or mark the source playing', async () => {
      vi.useFakeTimers()
      try {
        const buffer = audioContext.createBuffer(1, 44100, 44100)
        const scheduled = new Sound(audioContext, buffer, {
          setTimeout: window.setTimeout.bind(window),
          clearTimeout: window.clearTimeout.bind(window),
        })
        const onEnd = vi.fn()
        scheduled.on('end', onEnd)
        const now = audioContext.currentTime
        await scheduled.playAt(now + 2)
        await scheduled.stopAt(now + 1)
        scheduled.audioSourceNode.onended?.(new Event('ended'))
        await vi.advanceTimersByTimeAsync(2100)
        expect(scheduled.isPlaying).toBe(false)
        expect(onEnd).not.toHaveBeenCalled()
        scheduled.dispose()
      }
      finally {
        vi.useRealTimers()
      }
    })

    it('honors a rescheduled stop and emits stop once even when native completion arrives first', async () => {
      let now = 0
      Object.defineProperty(audioContext, 'currentTime', { get: () => now, configurable: true })
      const pending: (() => void)[] = []
      const scheduled = new Sound(audioContext, audioContext.createBuffer(1, 220500, 44100), {
        setTimeout(fn) {
          pending.push(fn)
          return pending.length
        },
        clearTimeout: () => {},
      })
      const stopped = vi.fn()
      const ended = vi.fn()
      scheduled.on('stop', stopped).on('end', ended)
      await scheduled.playAt(2)
      await scheduled.stopAt(1)
      await scheduled.stopAt(3)
      now = 1
      pending[1]()
      now = 2
      pending[0]()
      expect(scheduled.isPlaying).toBe(true)
      now = 3
      scheduled.audioSourceNode.onended?.(new Event('ended'))
      pending[2]()
      expect(scheduled.isPlaying).toBe(false)
      expect(stopped).toHaveBeenCalledOnce()
      expect(ended).not.toHaveBeenCalled()
      scheduled.dispose()
    })

    it('keeps a slow buffer playing past its nominal duration and emits end when Web Audio finishes', async () => {
      vi.useFakeTimers()
      const buffer = audioContext.createBuffer(1, 44100, 44100)
      const sound = new Sound(audioContext, buffer, {
        setTimeout: window.setTimeout.bind(window),
        clearTimeout: window.clearTimeout.bind(window),
      })
      const end = vi.fn()
      sound.on('end', end)

      try {
        await sound.play()
        sound.audioSourceNode.playbackRate.value = 0.5
        vi.advanceTimersByTime(1000)
        expect(sound.isPlaying).toBe(true)
        sound.audioSourceNode.onended?.(new Event('ended'))
        expect(end).toHaveBeenCalledOnce()
        expect(sound.isPlaying).toBe(false)
      }
      finally {
        vi.useRealTimers()
      }
    })

    it('finishes a scheduled sound even if the browser has not run its start-state timer', async () => {
      const buffer = audioContext.createBuffer(1, 441, 44100)
      const callbacks: Array<() => void> = []
      const sound = new Sound(audioContext, buffer, {
        setTimeout: fn => callbacks.push(fn),
      })
      const end = vi.fn()
      sound.on('end', end)

      await sound.playAt(audioContext.currentTime + 1)
      sound.audioSourceNode.onended?.(new Event('ended'))
      callbacks.forEach(fn => fn())
      expect(end).toHaveBeenCalledOnce()
      expect(sound.isPlaying).toBe(false)
    })
  })

  describe('event payloads', () => {
    it('play event includes time and source', async () => {
      const handler = vi.fn()
      sound.on('play', handler)
      sound.play()
      await settle(() => sound.isPlaying)
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({
            time: expect.any(Number),
            source: sound,
          }),
        }),
      )
    })

    it('stop event includes time and source', async () => {
      const handler = vi.fn()
      sound.on('stop', handler)
      sound.play()
      await settle(() => sound.isPlaying)
      sound.stop()
      await settle(() => !sound.isPlaying)
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({
            time: expect.any(Number),
            source: sound,
          }),
        }),
      )
    })
  })

  describe('dispose() event cleanup (TEST-03)', () => {
    it('event listeners do not fire after dispose()', async () => {
      const sound = createSound(audioContext)
      const playHandler = vi.fn()
      sound.on('play', playHandler)

      // First play — listener fires
      await sound.play()
      expect(playHandler).toHaveBeenCalledTimes(1)

      await sound.stop()

      // Dispose
      sound.dispose()

      // Attempting to play after dispose throws, so the listener can't fire via play()
      await expect(sound.play()).rejects.toThrow('Cannot play a disposed sound')

      // Verify handler was NOT called again
      expect(playHandler).toHaveBeenCalledTimes(1)
    })

    it('onended does not emit end event after dispose()', async () => {
      const sound = createSound(audioContext)
      const endHandler = vi.fn()
      sound.on('end', endHandler)

      await sound.play()

      // Get reference to audioSourceNode before dispose nullifies onended
      const sourceNode = sound.audioSourceNode

      sound.dispose()

      // onended was set to null by dispose(), so triggering it is a no-op
      expect(sourceNode.onended).toBeNull()
      expect(endHandler).not.toHaveBeenCalled()
    })

    it('stop event does not fire on dispose if not playing', () => {
      const sound = createSound(audioContext)
      const stopHandler = vi.fn()
      sound.on('stop', stopHandler)

      // Dispose without playing — should not emit stop
      sound.dispose()
      expect(stopHandler).not.toHaveBeenCalled()
    })
  })
})
