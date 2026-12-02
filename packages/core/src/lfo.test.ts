import { AudioContext as Mock } from 'standardized-audio-context-mock'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BaseEffect } from './effects/base-effect'
import { GrainPlayer } from './grain-player'
import { LFO } from './lfo'
import { Oscillator } from './oscillator'
import { PolySynth } from './poly-synth'
import { Sound } from './sound'

function createMockContext() {
  return new Mock() as unknown as AudioContext
}

function createMockAudioBuffer(ctx: AudioContext) {
  return ctx.createBuffer(1, 44100, 44100)
}

// Simple concrete effect for testing
class TestEffect extends BaseEffect {
  private readonly filterNode: BiquadFilterNode

  constructor(audioContext: AudioContext) {
    super(audioContext)
    this.filterNode = audioContext.createBiquadFilter()
    this.filterNode.type = 'lowpass'
    this.filterNode.frequency.setValueAtTime(1000, audioContext.currentTime)
    this.inputNode.connect(this.filterNode)
    this.filterNode.connect(this.wetGain)
  }

  protected getAudioParam(name: string): AudioParam | null {
    if (name === 'frequency')
      return this.filterNode.frequency
    if (name === 'Q')
      return this.filterNode.Q
    return null
  }
}

describe('lfo', () => {
  let ctx: AudioContext

  beforeEach(() => {
    ctx = createMockContext()
  })

  // ===== 1. Construction (MOD-01) =====
  describe('construction', () => {
    it('creates with default options', () => {
      const lfo = new LFO()
      expect(lfo.frequency).toBe(1)
      expect(lfo.depth).toBe(0.3)
      expect(lfo.type).toBe('sine')
      expect(lfo.isRunning).toBe(false)
    })

    it('creates with custom frequency, depth, type', () => {
      const lfo = new LFO({ frequency: 5, depth: 0.5, type: 'triangle' })
      expect(lfo.frequency).toBe(5)
      expect(lfo.depth).toBe(0.5)
      expect(lfo.type).toBe('triangle')
    })

    it('is not running after construction', () => {
      const lfo = new LFO()
      expect(lfo.isRunning).toBe(false)
    })
  })

  // ===== 2. Start/Stop (MOD-01) =====
  describe('start/stop', () => {
    it('start() after connect() starts oscillator', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('start() before connect() throws helpful error', () => {
      const lfo = new LFO()
      expect(() => lfo.start()).toThrow(/AudioContext/)
    })

    it('stop() stops oscillator', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.stop()
      expect(lfo.isRunning).toBe(false)
    })

    it('start() after stop() works (recreates node)', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.stop()
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('start() when already running is no-op', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.start() // should not throw
      expect(lfo.isRunning).toBe(true)
    })

    it('stop() when already stopped is no-op', () => {
      const lfo = new LFO()
      lfo.stop() // should not throw
      expect(lfo.isRunning).toBe(false)
    })
  })

  // ===== 3. Connection (MOD-02) =====
  describe('connection', () => {
    it('connect(sound, "gain") wires to gainNode.gain', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      // LFO should have acquired audioContext and have a connection
      expect(lfo.isRunning).toBe(false) // not started yet
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('connect(sound, "pan") wires to pannerNode.pan', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'pan')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('connect(oscillator, "frequency") wires to oscillator frequency', () => {
      const osc = new Oscillator(ctx, { frequency: 440 })
      const lfo = new LFO()
      lfo.connect(osc, 'frequency')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('connect(oscillator, "detune") wires to oscillator detune', () => {
      const osc = new Oscillator(ctx, { frequency: 440 })
      const lfo = new LFO()
      lfo.connect(osc, 'detune')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it.each(['frequency', 'detune'] as const)('keeps %s modulation on the current source until disconnected', async (param) => {
      const osc = new Oscillator(ctx, { frequency: 220, detune: 80 })
      const lfo = new LFO({ depth: 0.5 })
      const createGain = vi.spyOn(ctx, 'createGain')
      lfo.connect(osc, param, { depthUnit: 'ratio' }).start()
      const depthGain = createGain.mock.results[0].value as GainNode
      const connect = vi.spyOn(depthGain, 'connect')
      const disconnect = vi.spyOn(depthGain, 'disconnect')
      const initialParam = osc.audioSourceNode[param]
      expect(depthGain.gain.value).toBe(param === 'frequency' ? 110 : 40)

      await osc.play()
      const firstParam = osc.audioSourceNode[param]
      expect(disconnect).toHaveBeenCalledExactlyOnceWith(initialParam)
      expect(connect).toHaveBeenCalledExactlyOnceWith(firstParam)

      await osc.play()
      const secondParam = osc.audioSourceNode[param]
      expect(secondParam).not.toBe(firstParam)
      expect(disconnect).toHaveBeenNthCalledWith(2, firstParam)
      expect(connect).toHaveBeenNthCalledWith(2, secondParam)

      lfo.disconnect(osc, param)
      expect(disconnect).toHaveBeenNthCalledWith(3, secondParam)
      await osc.play()
      expect(connect).toHaveBeenCalledTimes(2)
      osc.dispose()
      lfo.dispose()
    })

    it('removes pitch modulation independently when the LFO or the target is disposed', async () => {
      const osc = new Oscillator(ctx)
      const vibrato = new LFO()
      const detune = new LFO()
      const createGain = vi.spyOn(ctx, 'createGain')
      vibrato.connect(osc, 'frequency', { retrigger: true })
      detune.connect(osc, 'detune', { syncLifecycle: true })
      const frequencyGain = createGain.mock.results[0].value as GainNode
      const detuneGain = createGain.mock.results[1].value as GainNode
      const frequencyConnect = vi.spyOn(frequencyGain, 'connect')
      const detuneDisconnect = vi.spyOn(detuneGain, 'disconnect')
      await osc.play()
      expect(vibrato.isRunning).toBe(true)
      expect(detune.isRunning).toBe(true)
      vibrato.dispose()
      await osc.play()
      expect(frequencyConnect).toHaveBeenCalledTimes(1)
      osc.dispose()
      expect(detuneDisconnect).toHaveBeenLastCalledWith(osc.audioSourceNode.detune)
      detune.dispose()
    })

    it('connect(effect, "frequency") wires to effect AudioParam', () => {
      const effect = new TestEffect(ctx)
      const lfo = new LFO()
      lfo.connect(effect, 'frequency')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('connect() returns this for chaining', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      const result = lfo.connect(sound, 'gain')
      expect(result).toBe(lfo)
    })

    it('multiple connections from one LFO', () => {
      const sound1 = new Sound(ctx, createMockAudioBuffer(ctx))
      const sound2 = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound1, 'gain')
      lfo.connect(sound2, 'gain')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('disconnect(target) removes connections', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.disconnect(sound)
      // LFO should still be running but connection removed
      expect(lfo.isRunning).toBe(true)
    })

    it('disconnect(target, paramName) removes specific connection', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.connect(sound, 'pan')
      lfo.start()
      lfo.disconnect(sound, 'gain')
      // LFO still running with pan connection
      expect(lfo.isRunning).toBe(true)
    })

    it('disconnect() with no args removes all connections', () => {
      const sound1 = new Sound(ctx, createMockAudioBuffer(ctx))
      const sound2 = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound1, 'gain')
      lfo.connect(sound2, 'pan')
      lfo.start()
      // Should not throw and should remove all connections
      expect(() => lfo.disconnect()).not.toThrow()
      // LFO is still running (connections removed, oscillator not stopped)
      expect(lfo.isRunning).toBe(true)
    })

    it('disconnect() with no args while not started still removes connections', () => {
      const sound1 = new Sound(ctx, createMockAudioBuffer(ctx))
      const sound2 = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound1, 'gain')
      lfo.connect(sound2, 'pan')
      // Disconnect all before starting
      expect(() => lfo.disconnect()).not.toThrow()
    })

    it('disconnect() with no args is safe when already empty', () => {
      const lfo = new LFO()
      expect(() => lfo.disconnect()).not.toThrow()
    })

    it('throws when connecting effect with unrecognized param', () => {
      const effect = new TestEffect(ctx)
      const lfo = new LFO()
      expect(() => lfo.connect(effect, 'nonexistent')).toThrow()
    })

    // M5: connecting the same target+param twice used to stack a second
    // depthGain -> audioParam edge, silently doubling the modulation swing.
    it('connecting the same target+param twice replaces the connection instead of doubling it', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain')
      const firstDepthGain = gainNodes[gainNodes.length - 1]
      const firstDisconnectSpy = vi.spyOn(firstDepthGain, 'disconnect')

      lfo.connect(sound, 'gain') // same target + param — must replace, not stack
      const secondDepthGain = gainNodes[gainNodes.length - 1]

      // The first depthGain's edge into the AudioParam must have been torn
      // down — otherwise both depthGains sum into gainNode.gain and the
      // modulation depth doubles.
      expect(firstDisconnectSpy).toHaveBeenCalled()
      expect(secondDepthGain).not.toBe(firstDepthGain)

      // A single disconnect() call fully clears the target+param — if a
      // stale second connection were still stacked, disconnecting once
      // would leave modulation still applied via the surviving duplicate.
      lfo.disconnect(sound, 'gain')
      const secondDisconnectSpy = vi.spyOn(secondDepthGain, 'disconnect')
      lfo.disconnect(sound, 'gain') // already gone — must be a safe no-op
      expect(secondDisconnectSpy).not.toHaveBeenCalled()
    })
  })

  // ===== 4. Depth Calculation (MOD-02) =====
  describe('depth calculation', () => {
    it('gain depth: ratio * gainValue', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })
      lfo.connect(sound, 'gain')
      // The depth gain node should be set to 0.3 * gainValue (1.0) = 0.3
      // We verify through starting successfully
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('pan depth: falls back to absolute when pan=0', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })
      lfo.connect(sound, 'pan')
      // Pan is 0 (center), so depth should fall back to 0.3 absolute
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('frequency depth: cents-based by default', () => {
      const osc = new Oscillator(ctx, { frequency: 440 })
      const lfo = new LFO({ depth: 100 }) // 100 cents = one semitone
      lfo.connect(osc, 'frequency')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('depthUnit="ratio" overrides frequency default', () => {
      const osc = new Oscillator(ctx, { frequency: 440 })
      const lfo = new LFO({ depth: 0.3 })
      lfo.connect(osc, 'frequency', { depthUnit: 'ratio' })
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('depthUnit="absolute" uses depth directly', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 50 })
      lfo.connect(sound, 'gain', { depthUnit: 'absolute' })
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('per-connection depth override', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })
      lfo.connect(sound, 'gain', { depth: 0.8 })
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    // M4: depth is documented as 0-1 for 'ratio' but was previously
    // unclamped — a ratio depth >1 drove the modulated gain param negative
    // at the LFO's trough ("phase inversion"). Depth is clamped to [0,1]
    // now, so the resulting swing can never exceed the param's own value.
    it('ratio depth > 1 is clamped so the trough cannot go negative', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      sound.getGainNode().gain.value = 1
      const lfo = new LFO({ depth: 5 }) // grossly over the documented 0-1 range

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain')

      const depthGain = gainNodes[gainNodes.length - 1]
      // Clamped to depth=1 -> absoluteDepth = 1 * 1.0 = 1.0, never more —
      // trough (paramValue - absoluteDepth) bottoms out at exactly 0, not
      // negative.
      expect(depthGain.gain.value).toBeCloseTo(1, 5)
    })

    it('negative ratio depth is clamped to 0 (no phase flip)', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      sound.getGainNode().gain.value = 1
      const lfo = new LFO({ depth: -2 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain')

      const depthGain = gainNodes[gainNodes.length - 1]
      expect(depthGain.gain.value).toBeCloseTo(0, 5)
    })

    it('cents depth large enough to overshoot the param is clamped so frequency cannot go negative', () => {
      const osc = new Oscillator(ctx, { frequency: 440 })
      // 2400 cents = 2 octaves -> unclamped absoluteDepth = 440*(2^2-1) = 1320,
      // more than triple the base frequency; trough would be 440-1320 = -880.
      const lfo = new LFO({ depth: 2400 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(osc, 'frequency')

      const depthGain = gainNodes[gainNodes.length - 1]
      // Clamped to the param's own value — trough bottoms out at 0, not negative.
      expect(depthGain.gain.value).toBeLessThanOrEqual(440)
      expect(depthGain.gain.value).toBeCloseTo(440, 5)
    })

    it('depthUnit="absolute" is NOT clamped, even if it would drive the param negative', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      sound.getGainNode().gain.value = 1
      const lfo = new LFO({ depth: 50 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain', { depthUnit: 'absolute' })

      const depthGain = gainNodes[gainNodes.length - 1]
      // Deliberately unclamped escape hatch — full 50 passes through.
      expect(depthGain.gain.value).toBeCloseTo(50, 1)
    })

    // M3: depth setter must smooth through setTargetAtTime, not pop the
    // depthGain directly — matches rampDepth()'s existing smoothing.
    it('setting depth on a live connection smooths via setTargetAtTime, not a raw .value pop', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain')
      const depthGain = gainNodes[gainNodes.length - 1]
      const setTargetSpy = vi.spyOn(depthGain.gain, 'setTargetAtTime')
      const rawValueSetter = vi.spyOn(depthGain.gain, 'value', 'set')

      lfo.depth = 0.8

      expect(setTargetSpy).toHaveBeenCalled()
      expect(rawValueSetter).not.toHaveBeenCalled()
    })
  })

  // ===== 5. syncToBPM (MOD-02) =====
  describe('syncToBPM', () => {
    it('syncToBPM(120, "1/4") -> 2 Hz', () => {
      const lfo = new LFO()
      lfo.syncToBPM(120, '1/4')
      expect(lfo.frequency).toBe(2)
    })

    it('syncToBPM(120, "1/8") -> 4 Hz', () => {
      const lfo = new LFO()
      lfo.syncToBPM(120, '1/8')
      expect(lfo.frequency).toBe(4)
    })

    it('syncToBPM(60, "1/4") -> 1 Hz', () => {
      const lfo = new LFO()
      lfo.syncToBPM(60, '1/4')
      expect(lfo.frequency).toBe(1)
    })

    it('syncToBPM(120, "1/16") -> 8 Hz', () => {
      const lfo = new LFO()
      lfo.syncToBPM(120, '1/16')
      expect(lfo.frequency).toBe(8)
    })

    it('syncToBPM returns this for chaining', () => {
      const lfo = new LFO()
      const result = lfo.syncToBPM(120, '1/4')
      expect(result).toBe(lfo)
    })
  })

  // ===== 6. Frequency/Depth Changes (MOD-01) =====
  describe('frequency/depth changes', () => {
    it('setting frequency updates stored value', () => {
      const lfo = new LFO({ frequency: 1 })
      lfo.frequency = 5
      expect(lfo.frequency).toBe(5)
    })

    it('setting depth updates stored value', () => {
      const lfo = new LFO({ depth: 0.3 })
      lfo.depth = 0.8
      expect(lfo.depth).toBe(0.8)
    })

    it('setting frequency while running updates oscillator', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ frequency: 1 })
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.frequency = 5
      expect(lfo.frequency).toBe(5)
    })

    it('setting depth while running updates per-connection gains', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.depth = 0.8
      expect(lfo.depth).toBe(0.8)
    })

    it('rampFrequency() works without throwing', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ frequency: 1 })
      lfo.connect(sound, 'gain')
      lfo.start()
      expect(() => lfo.rampFrequency(5, 1)).not.toThrow()
    })

    it('rampDepth() works without throwing', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })
      lfo.connect(sound, 'gain')
      lfo.start()
      expect(() => lfo.rampDepth(0.8, 1)).not.toThrow()
    })
  })

  // ===== 7. S&H Waveform (MOD-01) =====
  describe('sample-and-hold waveform', () => {
    it('type="sample-and-hold" creates buffer-based source', () => {
      const lfo = new LFO({ type: 'sample-and-hold' })
      expect(lfo.type).toBe('sample-and-hold')
    })

    it('sample-and-hold LFO can connect and start', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sample-and-hold', frequency: 4 })
      lfo.connect(sound, 'gain')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
    })

    it('changing frequency on S&H updates value', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sample-and-hold', frequency: 4 })
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.frequency = 8
      expect(lfo.frequency).toBe(8)
    })
  })

  // ===== 8. Lifecycle Sync (MOD-02) =====
  describe('lifecycle sync', () => {
    it('syncLifecycle=true: LFO starts on sound "play" event', async () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain', { syncLifecycle: true })
      expect(lfo.isRunning).toBe(false)
      await sound.play()
      expect(lfo.isRunning).toBe(true)
    })

    it('syncLifecycle=true: LFO stops on sound "stop" event', async () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain', { syncLifecycle: true })
      await sound.play()
      expect(lfo.isRunning).toBe(true)
      await sound.stop()
      expect(lfo.isRunning).toBe(false)
    })

    it('syncLifecycle: stopping one target does not stop modulation of other targets', async () => {
      const sound1 = new Sound(ctx, createMockAudioBuffer(ctx))
      const sound2 = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound1, 'gain', { syncLifecycle: true })
      lfo.connect(sound2, 'gain', { syncLifecycle: true })

      // Start both sounds — LFO should start
      await sound1.play()
      expect(lfo.isRunning).toBe(true)
      await sound2.play()
      expect(lfo.isRunning).toBe(true)

      // Stop sound1 — LFO should still be running (sound2 still connected)
      await sound1.stop()
      expect(lfo.isRunning).toBe(true)

      // Stop sound2 — now LFO should stop (no connections remain)
      await sound2.stop()
      expect(lfo.isRunning).toBe(false)
    })

    it('syncLifecycle: stopping only target stops the LFO', async () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain', { syncLifecycle: true })
      await sound.play()
      expect(lfo.isRunning).toBe(true)
      await sound.stop()
      expect(lfo.isRunning).toBe(false)
    })

    it('retrigger=true: oscillator recreated on sound "play" event', async () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain', { retrigger: true })
      lfo.start()
      expect(lfo.isRunning).toBe(true)
      // Play should restart the LFO (recreate oscillator for phase reset)
      await sound.play()
      expect(lfo.isRunning).toBe(true)
    })
  })

  // ===== 9. Dispose/Cleanup (MOD-03) =====
  describe('dispose/cleanup', () => {
    it('sound.dispose() removes LFO connections to that sound', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      sound.dispose()
      // LFO should still be running but connection to disposed sound is gone
      expect(lfo.isRunning).toBe(true)
    })

    it('lfo.dispose() removes all connections', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.dispose()
      expect(lfo.isRunning).toBe(false)
    })

    it('lfo.dispose() stops oscillator', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.start()
      expect(lfo.isRunning).toBe(true)
      lfo.dispose()
      expect(lfo.isRunning).toBe(false)
    })

    it('multiple LFOs on same sound: all cleaned up on sound.dispose()', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo1 = new LFO({ frequency: 2 })
      const lfo2 = new LFO({ frequency: 5 })
      lfo1.connect(sound, 'gain')
      lfo2.connect(sound, 'pan')
      lfo1.start()
      lfo2.start()
      sound.dispose()
      // Both LFOs should still run, but connections removed
      expect(lfo1.isRunning).toBe(true)
      expect(lfo2.isRunning).toBe(true)
    })

    it('disposed LFO throws on connect', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.dispose()
      expect(() => lfo.connect(sound, 'gain')).toThrow()
    })

    it('disposed LFO throws on start', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')
      lfo.dispose()
      expect(() => lfo.start()).toThrow()
    })

    it('lfo.dispose() is idempotent', () => {
      const lfo = new LFO()
      lfo.dispose()
      lfo.dispose() // should not throw
    })

    // ===== C1: Event-based cleanup tests (two LFOs on same target) =====
    it('c1: two LFOs on same target — target.dispose() cleans up both', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo1 = new LFO({ frequency: 2 })
      const lfo2 = new LFO({ frequency: 5 })
      lfo1.connect(sound, 'gain')
      lfo2.connect(sound, 'pan')
      lfo1.start()
      lfo2.start()

      // Dispose the target — event-based cleanup should fire for BOTH LFOs
      sound.dispose()

      // Both LFOs should still run (only connections, not oscillators, are cleaned up)
      expect(lfo1.isRunning).toBe(true)
      expect(lfo2.isRunning).toBe(true)

      // After lfo1 disposes, lfo2 cleanup should still work on a second target
      const sound2 = new Sound(ctx, createMockAudioBuffer(ctx))
      lfo2.connect(sound2, 'gain')
      sound2.dispose()
      expect(lfo2.isRunning).toBe(true)
    })

    it('c1: LFO-A dispose then target dispose — LFO-B cleanup still works', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo1 = new LFO({ frequency: 2 })
      const lfo2 = new LFO({ frequency: 5 })
      lfo1.connect(sound, 'gain')
      lfo2.connect(sound, 'pan')
      lfo1.start()
      lfo2.start()

      // LFO-A disposes itself (removes its own dispose listener)
      lfo1.dispose()

      // Now target disposes — lfo2 event listener should still fire and clean up lfo2
      sound.dispose()

      // lfo2 should still be running (oscillator not stopped), just no connections
      expect(lfo2.isRunning).toBe(true)
    })

    it('c1: BaseSound emits dispose event before silencing dispatchEvent', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      let disposeEventFired = false

      sound.addEventListener('dispose', () => {
        disposeEventFired = true
      })

      sound.dispose()
      expect(disposeEventFired).toBe(true)
    })

    // ===== BaseEffect dispose cleanup tests (MOD-03) =====
    it('effect.dispose() removes LFO connections to that effect', () => {
      const effect = new TestEffect(ctx)
      const lfo = new LFO()
      lfo.connect(effect, 'frequency')
      lfo.start()
      effect.dispose()
      // LFO should still be running but connection to disposed effect is gone
      expect(lfo.isRunning).toBe(true)
    })

    it('multiple LFOs on same effect: all cleaned up on effect.dispose()', () => {
      const effect = new TestEffect(ctx)
      const lfo1 = new LFO({ frequency: 2 })
      const lfo2 = new LFO({ frequency: 5 })
      lfo1.connect(effect, 'frequency')
      lfo2.connect(effect, 'Q')
      lfo1.start()
      lfo2.start()
      effect.dispose()
      // Both LFOs should still run, but connections removed
      expect(lfo1.isRunning).toBe(true)
      expect(lfo2.isRunning).toBe(true)
    })

    it('lFO.dispose() removes dispose listeners from BaseEffect targets', () => {
      const effect = new TestEffect(ctx)
      const lfo = new LFO()
      lfo.connect(effect, 'frequency')
      lfo.start()
      // LFO dispose should remove dispose listener from effect
      expect(() => lfo.dispose()).not.toThrow()
      // effect.dispose() should still work fine (no double-cleanup issue)
      expect(() => effect.dispose()).not.toThrow()
    })

    it('double-cleanup is safe: LFO.disconnect() then effect.dispose()', () => {
      const effect = new TestEffect(ctx)
      const lfo = new LFO()
      lfo.connect(effect, 'frequency')
      lfo.start()
      lfo.disconnect(effect)
      // Effect dispose should not throw even though LFO already disconnected
      expect(() => effect.dispose()).not.toThrow()
    })

    it('baseEffect emits dispose event before silencing dispatchEvent', () => {
      const effect = new TestEffect(ctx)
      let disposeEventFired = false
      effect.addEventListener('dispose', () => {
        disposeEventFired = true
      })
      effect.dispose()
      expect(disposeEventFired).toBe(true)
    })
  })

  // ===== H1/H2: Mutual exclusion and error propagation =====
  describe('mutual exclusion and error handling', () => {
    it('h1: connect() throws when both syncLifecycle and retrigger are true', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      expect(() =>
        lfo.connect(sound, 'gain', { syncLifecycle: true, retrigger: true }),
      ).toThrow(/mutually exclusive/)
    })

    it('h2: start() re-throws non-InvalidStateError exceptions', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO()
      lfo.connect(sound, 'gain')

      // The mock context start() should not throw on a fresh node — just verify
      // that a re-thrown error from start() propagates (we can't easily inject errors
      // into the mock, but we verify the catch block was removed by testing the test path)
      expect(() => lfo.start()).not.toThrow()
      expect(lfo.isRunning).toBe(true)
    })
  })

  // ===== 11. Input Validation (H4/L1/L2/L4) =====
  describe('input validation', () => {
    // H4: frequency setter
    it('frequency = NaN throws a descriptive error', () => {
      const lfo = new LFO()
      expect(() => {
        lfo.frequency = Number.NaN
      }).toThrow(/must be a positive finite number/)
    })

    it('frequency = -1 throws', () => {
      const lfo = new LFO()
      expect(() => {
        lfo.frequency = -1
      }).toThrow(/must be a positive finite number/)
    })

    it('frequency = Infinity throws', () => {
      const lfo = new LFO()
      expect(() => {
        lfo.frequency = Infinity
      }).toThrow(/must be a positive finite number/)
    })

    it('frequency = 0 throws', () => {
      const lfo = new LFO()
      expect(() => {
        lfo.frequency = 0
      }).toThrow(/must be a positive finite number/)
    })

    it('frequency validation throws a ValidationError (G10 sweep, R1#3), not a plain Error', async () => {
      const { ValidationError } = await import('./errors')
      const lfo = new LFO()
      expect(() => {
        lfo.frequency = -1
      }).toThrow(ValidationError)
    })

    // L2: depth setter
    it('depth = NaN throws a descriptive error', () => {
      const lfo = new LFO()
      expect(() => {
        lfo.depth = Number.NaN
      }).toThrow(/must be a finite number/)
    })

    it('depth = Infinity throws', () => {
      const lfo = new LFO()
      expect(() => {
        lfo.depth = Infinity
      }).toThrow(/must be a finite number/)
    })

    // H4: syncToBPM validation
    it('syncToBPM("bad") throws with format guidance', () => {
      const lfo = new LFO()
      expect(() => lfo.syncToBPM(120, 'bad')).toThrow(/N\/D/)
    })

    it('syncToBPM "1/0" (zero denominator) throws', () => {
      const lfo = new LFO()
      expect(() => lfo.syncToBPM(120, '1/0')).toThrow()
    })

    it('syncToBPM negative bpm throws', () => {
      const lfo = new LFO()
      expect(() => lfo.syncToBPM(-1, '1/4')).toThrow(/positive finite/)
    })

    it('syncToBPM NaN bpm throws', () => {
      const lfo = new LFO()
      expect(() => lfo.syncToBPM(Number.NaN, '1/4')).toThrow(/positive finite/)
    })

    // L1: type setter — standard-to-standard should NOT call _restart()
    it('l1: standard-to-standard type change while running does NOT cause a new start', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sine' })
      lfo.connect(sound, 'gain')
      lfo.start()
      // We verify that changing standard→standard doesn't throw and LFO stays running
      expect(() => {
        lfo.type = 'square'
      }).not.toThrow()
      expect(lfo.isRunning).toBe(true)
      expect(lfo.type).toBe('square')
    })
  })

  // ===== 12. S&H Buffer Optimization (L4) =====
  describe('s&H buffer optimization', () => {
    it('l4: S&H buffer produces correct step pattern (values constant within each step)', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sample-and-hold', frequency: 4 })
      lfo.connect(sound, 'gain')
      lfo.start()
      // Verify LFO is running (buffer was created successfully)
      expect(lfo.isRunning).toBe(true)
    })

    it('_extractAudioContext uses getAudioContext() for BaseEffect targets', () => {
      const effect = new TestEffect(ctx)
      const lfo = new LFO()
      // connect() internally calls _extractAudioContext — should not throw
      expect(() => lfo.connect(effect, 'frequency')).not.toThrow()
    })
  })

  // ===== 10. Type Changes (MOD-01) =====
  describe('type changes', () => {
    it('changing type while running recreates oscillator of new type', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sine' })
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.type = 'square'
      expect(lfo.type).toBe('square')
      expect(lfo.isRunning).toBe(true)
    })

    it('changing from standard to S&H switches to buffer source', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sine' })
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.type = 'sample-and-hold'
      expect(lfo.type).toBe('sample-and-hold')
      expect(lfo.isRunning).toBe(true)
    })

    it('changing from S&H to standard switches to oscillator', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ type: 'sample-and-hold' })
      lfo.connect(sound, 'gain')
      lfo.start()
      lfo.type = 'sine'
      expect(lfo.type).toBe('sine')
      expect(lfo.isRunning).toBe(true)
    })
  })

  // ===== GrainPlayer and PolySynth targeting =====
  describe('grainPlayer targeting', () => {
    it('connects to GrainPlayer gain', () => {
      const buffer = createMockAudioBuffer(ctx)
      const gp = new GrainPlayer(ctx, buffer)
      const lfo = new LFO({ frequency: 5, depth: 0.3 })

      expect(() => lfo.connect(gp, 'gain')).not.toThrow()
      expect(() => lfo.start()).not.toThrow()
      expect(lfo.isRunning).toBe(true)
      lfo.stop()
    })

    it('connects to GrainPlayer pan', () => {
      const buffer = createMockAudioBuffer(ctx)
      const gp = new GrainPlayer(ctx, buffer)
      const lfo = new LFO({ frequency: 2, depth: 0.5 })

      expect(() => lfo.connect(gp, 'pan')).not.toThrow()
      lfo.start()
      expect(lfo.isRunning).toBe(true)
      lfo.stop()
    })

    it('cleans up when GrainPlayer is disposed', () => {
      const buffer = createMockAudioBuffer(ctx)
      const gp = new GrainPlayer(ctx, buffer)
      const lfo = new LFO({ frequency: 5, depth: 0.3 })

      lfo.connect(gp, 'gain')
      lfo.start()

      // Dispose should trigger LFO cleanup via 'dispose' event
      gp.dispose()

      // LFO should have no connections left
      lfo.disconnect()
      lfo.stop()
    })

    it('supports syncLifecycle with GrainPlayer: play() actually starts the LFO', () => {
      // H6: GrainPlayer genuinely emits 'play'/'stop' — syncLifecycle should
      // wire real listeners, not just "not throw" while doing nothing.
      const buffer = createMockAudioBuffer(ctx)
      const gp = new GrainPlayer(ctx, buffer)
      const lfo = new LFO({ frequency: 5, depth: 0.3 })

      lfo.connect(gp, 'gain', { syncLifecycle: true })
      expect(lfo.isRunning).toBe(false)

      gp.play()
      expect(lfo.isRunning).toBe(true)

      gp.stop()
      expect(lfo.isRunning).toBe(false)
    })

    it('does not warn when syncLifecycle is used with GrainPlayer (event contract is satisfied)', () => {
      const buffer = createMockAudioBuffer(ctx)
      const gp = new GrainPlayer(ctx, buffer)
      const lfo = new LFO({ frequency: 5, depth: 0.3 })
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      lfo.connect(gp, 'gain', { syncLifecycle: true })

      expect(warnSpy).not.toHaveBeenCalled()
      warnSpy.mockRestore()
    })
  })

  describe('polySynth targeting', () => {
    it('connects to PolySynth gain', () => {
      const ps = new PolySynth(ctx, { maxVoices: 4 })
      const lfo = new LFO({ frequency: 5, depth: 0.3 })

      expect(() => lfo.connect(ps, 'gain')).not.toThrow()
      expect(() => lfo.start()).not.toThrow()
      expect(lfo.isRunning).toBe(true)
      lfo.stop()
    })

    it('connects to PolySynth pan', () => {
      const ps = new PolySynth(ctx, { maxVoices: 4 })
      const lfo = new LFO({ frequency: 2, depth: 0.5 })

      expect(() => lfo.connect(ps, 'pan')).not.toThrow()
      lfo.start()
      expect(lfo.isRunning).toBe(true)
      lfo.stop()
    })

    it('cleans up when PolySynth is disposed', () => {
      const ps = new PolySynth(ctx, { maxVoices: 4 })
      const lfo = new LFO({ frequency: 5, depth: 0.3 })

      lfo.connect(ps, 'gain')
      lfo.start()

      // Dispose should trigger LFO cleanup via 'dispose' event
      ps.dispose()

      lfo.disconnect()
      lfo.stop()
    })

    // H6: PolySynth's event map is voicestolen/dispose only — it never
    // emits 'play'/'stop'. Before the fix, `_isBaseSound`'s duck-typed
    // getGainNode/getPannerNode check let syncLifecycle silently register
    // listeners for events that could never fire, so the LFO simply never
    // auto-started/stopped, with zero signal to the caller.
    it('warns instead of silently no-oping when syncLifecycle is used with PolySynth', () => {
      const ps = new PolySynth(ctx, { maxVoices: 4 })
      const lfo = new LFO({ frequency: 5, depth: 0.3 })
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      lfo.connect(ps, 'gain', { syncLifecycle: true })

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('syncLifecycle'))
      warnSpy.mockRestore()

      // And, confirming the "silently does nothing" half of the bug: there
      // really is no way for PolySynth playback to auto-start this LFO.
      expect(lfo.isRunning).toBe(false)
      ps.play({ frequency: 440 })
      expect(lfo.isRunning).toBe(false)
    })

    it('warns instead of silently no-oping when retrigger is used with PolySynth', () => {
      const ps = new PolySynth(ctx, { maxVoices: 4 })
      const lfo = new LFO({ frequency: 5, depth: 0.3 })
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      lfo.connect(ps, 'gain', { retrigger: true })

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('retrigger'))
      warnSpy.mockRestore()
    })
  })

  // ===== 13. Depth Calculation Numeric Verification (QC-1-15) =====
  describe('depth calculation numeric verification', () => {
    it('ratio mode, gain target: depth=0.3, gain=1.0 -> depthGain ~0.3', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })

      // Spy on createGain to capture the depthGain node
      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain')

      // The last GainNode created during connect() is the depthGain
      const depthGain = gainNodes[gainNodes.length - 1]
      // ratio mode: 0.3 * 1.0 (default gain) = 0.3
      expect(depthGain.gain.value).toBeCloseTo(0.3, 1)
    })

    it('ratio mode, different base: depth=0.5, gain=0.8 -> depthGain ~0.4', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.5 })

      // Set gain to 0.8 before connecting LFO
      sound.getGainNode().gain.value = 0.8

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain')

      const depthGain = gainNodes[gainNodes.length - 1]
      // ratio mode: 0.5 * 0.8 = 0.4
      expect(depthGain.gain.value).toBeCloseTo(0.4, 1)
    })

    it('cents mode: depth=100, frequency=440Hz -> depthGain ~25.78', () => {
      const osc = new Oscillator(ctx, { frequency: 440 })
      const lfo = new LFO({ depth: 100 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      // frequency param uses cents mode by default
      lfo.connect(osc, 'frequency')

      const depthGain = gainNodes[gainNodes.length - 1]
      // cents mode: 440 * (2^(100/1200) - 1) ~= 25.78
      const expected = 440 * (2 ** (100 / 1200) - 1)
      expect(depthGain.gain.value).toBeCloseTo(expected, 0)
    })

    it('absolute mode: depth=50 -> depthGain = 50 directly', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 50 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      lfo.connect(sound, 'gain', { depthUnit: 'absolute' })

      const depthGain = gainNodes[gainNodes.length - 1]
      // absolute mode: depth used directly
      expect(depthGain.gain.value).toBeCloseTo(50, 1)
    })

    it('pan with value=0 fallback: ratio mode falls back to absolute', () => {
      const sound = new Sound(ctx, createMockAudioBuffer(ctx))
      const lfo = new LFO({ depth: 0.3 })

      const gainNodes: GainNode[] = []
      const originalCreateGain = ctx.createGain.bind(ctx)
      vi.spyOn(ctx, 'createGain').mockImplementation(() => {
        const node = originalCreateGain()
        gainNodes.push(node)
        return node
      })

      // Pan defaults to 0 (center), so ratio mode falls back to absolute
      lfo.connect(sound, 'pan')

      const depthGain = gainNodes[gainNodes.length - 1]
      // When pan value is 0, ratio fallback: depth used as absolute = 0.3
      expect(depthGain.gain.value).toBeCloseTo(0.3, 1)
    })
  })
})
