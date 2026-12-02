import type { GrooveboxState } from './state'
import { defaultState, STEPS } from './state'

function hits(...steps: number[]): number[] {
  return Array.from({ length: STEPS }, (_, index) => Number(steps.includes(index)))
}

function notes(steps: Record<number, string>): (string | null)[] {
  return Array.from({ length: STEPS }, (_, index) => steps[index] ?? null)
}

export const PRESETS: Record<'House' | 'Boom Bap' | 'Breaks', GrooveboxState> = {
  'House': {
    ...defaultState(),
    bpm: 124,
    swing: 8,
    drums: {
      kick: hits(0, 4, 8, 12, 16, 20, 24, 28),
      snare: hits(31),
      hihat: hits(2, 6, 10, 14, 18, 22, 26, 29, 30),
      clap: hits(4, 12, 20, 28),
    },
    bass: notes({ 0: 'A1', 2: 'A1', 4: 'A1', 6: 'E2', 8: 'A1', 10: 'A1', 12: 'G2', 14: 'E2', 16: 'A1', 18: 'A1', 20: 'A1', 22: 'E2', 24: 'A1', 26: 'C2', 28: 'E2', 30: 'G2' }),
    lead: { on: true, patternId: 'up', root: 'A3' },
    fx: { delay: { time: 0.36, feedback: 0.24, send: 0.12 }, reverb: { send: 0.12 } },
  },
  'Boom Bap': {
    ...defaultState(),
    bpm: 90,
    swing: 55,
    drums: {
      kick: hits(0, 3, 6, 10, 16, 19, 24, 26),
      snare: hits(4, 12, 20, 28),
      hihat: hits(0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 31),
      clap: hits(12, 28),
    },
    bass: notes({ 0: 'D2', 6: 'C2', 10: 'D2', 16: 'D2', 24: 'C2', 27: 'D2' }),
    lead: { on: false, patternId: 'down', root: 'D4' },
    fx: { delay: { time: 0.33, feedback: 0.18, send: 0.06 }, reverb: { send: 0.09 } },
  },
  'Breaks': {
    ...defaultState(),
    bpm: 140,
    drums: {
      kick: hits(0, 6, 10, 15, 16, 18, 23, 26),
      snare: hits(4, 12, 20, 27, 28),
      hihat: hits(0, 2, 6, 7, 8, 10, 11, 14, 16, 18, 21, 22, 23, 24, 26, 29, 30, 31),
      clap: hits(12, 28),
    },
    bass: notes({ 0: 'E2', 6: 'E3', 10: 'G2', 14: 'D3', 16: 'E2', 19: 'E3', 23: 'G2', 26: 'E3', 30: 'D2' }),
    bassWave: 'sawtooth',
    lead: { on: true, patternId: 'updown', root: 'E4' },
    fx: { delay: { time: 0.214, feedback: 0.28, send: 0.1 }, reverb: { send: 0.1 } },
  },
}
