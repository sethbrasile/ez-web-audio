import type { Ref } from 'vue'
import type { DrumLane, GrooveboxState, LaneId } from './state'
import { useCleanup, useSequence, useSound, useTransport, useWhiteNoise } from '@ez-web-audio/vue'
import { audioContextAwareTimeout, createDelay, createFilterEffect, createReverb, getAudioContext, Oscillator, Sound } from 'ez-web-audio'
import { withBase } from 'vitepress'
import { ref, watch } from 'vue'
import { getDemoMasterBus } from '../demo-master-bus'
import { arpFrequency, noteFrequency } from './arp-patterns'
import { DRUM_LANES, laneAudible, LANES, STEPS } from './state'

export interface GrooveboxEngine {
  playing: Ref<boolean>
  currentStep: Ref<number>
  loading: Ref<boolean>
  start: () => Promise<void>
  stop: () => void
  applyState: (s: GrooveboxState) => void
}

type DrumBuffers = Record<DrumLane, AudioBuffer>

interface Mixer {
  apply: (s: GrooveboxState) => void
  step: (s: GrooveboxState, index: number, time: number) => void
  dispose: () => void
}

const laneLevels: Record<LaneId, number> = {
  kick: 0.47,
  snare: 0.33,
  // The four mono instruments pass through a center-panned stereo output.
  hihat: 0.20 * Math.SQRT2,
  clap: 0.28 * Math.SQRT2,
  bass: 0.23 * Math.SQRT2,
  lead: 0.11 * Math.SQRT2,
}

// A mixer belongs to one run. Stopping discards its delay and reverb tails,
// so restarting on a new preset cannot bring the previous pattern back.
function createMixer(ctx: AudioContext, buffers: DrumBuffers, currentStep: Ref<number>): Mixer {
  const clock = audioContextAwareTimeout(ctx)
  const playheadTimers = new Set<number>()
  const output = ctx.createGain()
  output.connect(getDemoMasterBus(ctx).input)
  const mix = ctx.createGain()
  mix.connect(output)
  const delaySend = ctx.createGain()
  const reverbSend = ctx.createGain()
  const delay = createDelay(ctx, { mix: 1 })
  const reverb = createReverb(ctx, { decay: 0.9, mix: 1 })
  for (const [send, effect] of [[delaySend, delay], [reverbSend, reverb]] as const) {
    mix.connect(send)
    send.connect(effect.input)
    effect.output.connect(output)
  }
  const lanes = {} as Record<LaneId, GainNode>
  for (const lane of LANES) {
    lanes[lane] = ctx.createGain()
    lanes[lane].gain.value = 0
    lanes[lane].connect(mix)
  }
  const bassFilter = createFilterEffect(ctx, 'lowpass', { frequency: 600, q: 0.7 })
  const clapFilter = createFilterEffect(ctx, 'bandpass', { frequency: 1700, q: 0.85 })
  bassFilter.output.connect(lanes.bass)
  clapFilter.output.connect(lanes.clap)
  const voices = new Set<Sound | Oscillator>()

  function playVoice(voice: Sound | Oscillator, target: AudioNode, at: number, duration?: number): void {
    voice.setDestination(target)
    voices.add(voice)
    function release(): void {
      voices.delete(voice)
      voice.dispose()
    }
    voice.once('end', release)
    if (duration !== undefined) {
      // The envelope already supplies the release. Give the single-use source
      // an exact end without replacing its automation with a second fade.
      voice.once('play', () => voice.audioSourceNode.stop(at + duration))
    }
    void voice.playAt(at).catch((error: unknown) => {
      release()
      console.error('Groovebox voice could not start', error)
    })
  }

  function drum(lane: DrumLane, at: number): void {
    const voice = new Sound(ctx, buffers[lane])
    if (lane === 'clap') {
      // Three closely spaced attacks followed by a short noisy tail.
      for (const offset of [0, 0.013, 0.026]) {
        voice.onPlaySet('gain').to(0).at(offset)
        voice.onPlaySet('gain').to(1).endingAt(offset + 0.002, 'linear')
        voice.onPlaySet('gain').to(0.01).endingAt(offset + (offset === 0.026 ? 0.105 : 0.011))
      }
      playVoice(voice, clapFilter.input, at, 0.14)
    }
    else {
      playVoice(voice, lanes[lane], at)
    }
  }

  function note(lane: 'bass' | 'lead', hz: number, wave: OscillatorType, at: number, length: number): void {
    const voice = new Oscillator(ctx, { frequency: hz, type: wave })
    voice.onPlayRamp('gain', 'linear').from(0).to(1).in(0.006)
    voice.onPlaySet('gain').to(0.001).endingAt(length)
    voice.onPlaySet('gain').to(0).endingAt(length + 0.004, 'linear')
    playVoice(voice, lane === 'bass' ? bassFilter.input : lanes.lead, at, length + 0.005)
  }

  function apply(s: GrooveboxState): void {
    for (const lane of LANES) {
      const audible = laneAudible(s, lane) && (lane !== 'lead' || s.lead.on)
      lanes[lane].gain.setTargetAtTime(audible ? laneLevels[lane] : 0, ctx.currentTime, 0.004)
    }
    if (delay.time !== s.fx.delay.time)
      delay.time = s.fx.delay.time
    if (delay.feedback !== s.fx.delay.feedback)
      delay.feedback = s.fx.delay.feedback
    delaySend.gain.setTargetAtTime(s.fx.delay.send, ctx.currentTime, 0.008)
    reverbSend.gain.setTargetAtTime(s.fx.reverb.send, ctx.currentTime, 0.008)
  }
  // Set these before the first hit; the default GainNode value is full send.
  delaySend.gain.value = 0
  reverbSend.gain.value = 0

  function step(s: GrooveboxState, index: number, time: number): void {
    const at = Math.max(ctx.currentTime, time)
    const id = clock.setTimeout(() => {
      playheadTimers.delete(id)
      currentStep.value = index
    }, (at - ctx.currentTime) * 1000)
    playheadTimers.add(id)
    for (const lane of DRUM_LANES) {
      if (s.drums[lane][index] && laneAudible(s, lane))
        drum(lane, at)
    }
    const beat = 60 / s.bpm
    const bass = s.bass[index]
    if (bass && laneAudible(s, 'bass'))
      note('bass', noteFrequency(bass), s.bassWave, at, beat * 0.43)
    if (index % 2 === 0 && s.lead.on && laneAudible(s, 'lead'))
      note('lead', arpFrequency(s.lead.root, s.lead.patternId, index / 2), 'triangle', at, beat * 0.38)
  }

  function dispose(): void {
    for (const id of playheadTimers)
      clock.clearTimeout(id)
    playheadTimers.clear()
    const end = ctx.currentTime + 0.008
    output.gain.setValueAtTime(1, ctx.currentTime)
    output.gain.linearRampToValueAtTime(0, end)
    // Allow the final gain ramp to render before disconnecting its output.
    window.setTimeout(() => {
      for (const voice of voices)
        voice.dispose()
      voices.clear()
      for (const node of [...Object.values(lanes), mix, delaySend, reverbSend, output])
        node.disconnect()
      for (const effect of [delay, reverb, bassFilter, clapFilter])
        effect.dispose()
    }, 20)
  }
  return { apply, step, dispose }
}

export function useGroovebox(state: Readonly<Ref<GrooveboxState>>): GrooveboxEngine {
  const playing = ref(false)
  const loading = ref(false)
  const currentStep = ref(-1)
  const transport = useTransport()
  const sequence = useSequence()
  const kick = useSound()
  const snare = useSound()
  const hihat = useSound()
  const clap = useWhiteNoise()
  const cleanup = useCleanup()
  let mixer: Mixer | null = null
  let pattern = state.value
  let pending: Promise<void> | null = null
  let requested = false
  let unmounted = false

  function applyState(s: GrooveboxState): void {
    pattern = s
    const tp = transport.instance.value
    if (tp) {
      tp.bpm = s.bpm
      tp.swing = s.swing / 100
    }
    mixer?.apply(s)
  }
  watch(state, applyState, { deep: true })

  async function prepareAndPlay(): Promise<void> {
    // Call the core initializer directly inside the gesture, before any samples load.
    const ctx = await getAudioContext()
    if (unmounted)
      return
    const tp = await transport.load({ bpm: pattern.bpm, ticksPerBeat: 12, timeSignature: [4, 4] })
    if (unmounted)
      return
    if (!sequence.instance.value) {
      const seq = await sequence.load(tp, { length: '2m', loop: true })
      if (unmounted)
        return
      tp.loopEnd = '2m'
      tp.loop = true
      tp.swingSubdivision = 1 / 8
      for (let index = 0; index < STEPS; index++) {
        seq.at(index / 4, time => mixer?.step(pattern, index, time))
      }
    }
    const url = (sample: string): string => withBase(`/audio/drum-samples/${sample}.wav`)
    const [k, s, h, c] = await Promise.all([
      kick.load(url('kick1')),
      snare.load(url('snare1')),
      hihat.load(url('hihat1')),
      clap.load(),
    ])
    if (!requested || unmounted)
      return
    mixer = createMixer(ctx, { kick: k.audioBuffer, snare: s.audioBuffer, hihat: h.audioBuffer, clap: c.audioBuffer }, currentStep)
    applyState(pattern)
    tp.start()
    playing.value = true
  }

  function start(): Promise<void> {
    if (unmounted || playing.value)
      return Promise.resolve()
    requested = true
    if (!pending) {
      loading.value = true
      pending = prepareAndPlay().catch((error) => {
        stop()
        if (!unmounted)
          throw error
      }).finally(() => {
        pending = null
        loading.value = false
      })
    }
    return pending
  }

  function stop(): void {
    requested = false
    transport.instance.value?.stop()
    mixer?.dispose()
    mixer = null
    currentStep.value = -1
    playing.value = false
  }

  cleanup.register({
    dispose() {
      unmounted = true
      stop()
      for (const resource of [sequence, transport, kick, snare, hihat, clap])
        resource.reset()
    },
  })
  return { playing, currentStep, loading, start, stop, applyState }
}
