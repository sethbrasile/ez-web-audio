export const STEPS = 32
export const DRUM_LANES = ['kick', 'snare', 'hihat', 'clap'] as const
export const LANES = [...DRUM_LANES, 'bass', 'lead'] as const
export const ARP_PATTERNS = ['up', 'down', 'updown'] as const
export const BASS_WAVES = ['triangle', 'sawtooth', 'square'] as const

export type DrumLane = typeof DRUM_LANES[number]
export type LaneId = typeof LANES[number]

const pitches = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function noteRange(firstMidi: number, lastMidi: number): string[] {
  return Array.from({ length: lastMidi - firstMidi + 1 }, (_, index) => {
    const midi = firstMidi + index
    return `${pitches[midi % 12]}${Math.floor(midi / 12) - 1}`
  })
}

export const BASS_NOTES = noteRange(33, 60) // A1 through C4
export const LEAD_ROOTS = noteRange(48, 83) // C3 through B5

export interface GrooveboxState {
  v: 1
  bpm: number
  swing: number
  drums: Record<DrumLane, number[]>
  bass: (string | null)[]
  bassWave: typeof BASS_WAVES[number]
  lead: { on: boolean, patternId: string, root: string }
  mutes: Partial<Record<LaneId, boolean>>
  solos: Partial<Record<LaneId, boolean>>
  fx: { delay: { time: number, feedback: number, send: number }, reverb: { send: number } }
}

export function defaultState(): GrooveboxState {
  return {
    v: 1,
    bpm: 120,
    swing: 0,
    drums: {
      kick: Array.from({ length: STEPS }, (_, i) => Number(i % 4 === 0)),
      snare: Array.from({ length: STEPS }, (_, i) => Number(i % 8 === 4)),
      hihat: Array.from({ length: STEPS }, (_, i) => Number(i % 4 === 2)),
      clap: Array.from({ length: STEPS }, () => 0),
    },
    bass: Array.from({ length: STEPS }, () => null),
    bassWave: 'triangle',
    lead: { on: false, patternId: 'up', root: 'A3' },
    mutes: {},
    solos: {},
    fx: { delay: { time: 0.25, feedback: 0.3, send: 0 }, reverb: { send: 0 } },
  }
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function bounded(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback
}

function choice<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.find(item => item === value) ?? fallback
}

function switches(value: unknown): Partial<Record<LaneId, boolean>> {
  const input = record(value)
  const result: Partial<Record<LaneId, boolean>> = {}
  for (const lane of LANES) {
    if (typeof input[lane] === 'boolean')
      result[lane] = input[lane]
  }
  return result
}

export function validateState(input: unknown): GrooveboxState {
  const value = record(input)
  const state = defaultState()
  if (value.v !== undefined && value.v !== state.v)
    return state

  state.bpm = bounded(value.bpm, 60, 180, state.bpm)
  state.swing = bounded(value.swing, 0, 100, state.swing)
  const drums = record(value.drums)
  for (const lane of DRUM_LANES) {
    const steps = drums[lane]
    if (Array.isArray(steps))
      state.drums[lane] = Array.from({ length: STEPS }, (_, i) => Number(steps[i] === 1))
  }
  const bass = value.bass
  if (Array.isArray(bass))
    state.bass = Array.from({ length: STEPS }, (_, i) => BASS_NOTES.includes(bass[i]) ? bass[i] : null)
  state.bassWave = choice(value.bassWave, BASS_WAVES, state.bassWave)
  const lead = record(value.lead)
  if (typeof lead.on === 'boolean')
    state.lead.on = lead.on
  state.lead.root = choice(lead.root, LEAD_ROOTS, state.lead.root)
  state.lead.patternId = choice(lead.patternId, ARP_PATTERNS, state.lead.patternId)
  state.mutes = switches(value.mutes)
  state.solos = switches(value.solos)

  const fx = record(value.fx)
  const delay = record(fx.delay)
  state.fx.delay.time = bounded(delay.time, 0.01, 1, state.fx.delay.time)
  state.fx.delay.feedback = bounded(delay.feedback, 0, 0.9, state.fx.delay.feedback)
  state.fx.delay.send = bounded(delay.send, 0, 1, state.fx.delay.send)
  state.fx.reverb.send = bounded(record(fx.reverb).send, 0, 1, state.fx.reverb.send)
  return state
}

export function laneAudible(state: GrooveboxState, lane: LaneId): boolean {
  return LANES.some(id => state.solos[id]) ? state.solos[lane] === true : !state.mutes[lane]
}
