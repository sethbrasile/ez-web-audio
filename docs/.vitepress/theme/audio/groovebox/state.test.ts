import { describe, expect, it } from 'vitest'
import { ARP_PATTERNS, BASS_NOTES, defaultState, DRUM_LANES, laneAudible, LEAD_ROOTS, STEPS, validateState } from './state'

describe('groovebox state', () => {
  it('creates independent tracks for all 32 steps and a valid starting mix', () => {
    const a = defaultState()
    const b = defaultState()
    expect(validateState(a)).toEqual(a)
    expect(a.bpm).toBe(120)
    for (const lane of DRUM_LANES) {
      expect(a.drums[lane]).toHaveLength(STEPS)
      expect(a.drums[lane]).not.toBe(b.drums[lane])
    }
    expect(a.bass).toHaveLength(STEPS)
    expect(a.fx.delay).not.toBe(b.fx.delay)
  })

  it('bounds numbers and repairs malformed fields independently', () => {
    const state = validateState({
      bpm: 300,
      swing: -5,
      drums: { kick: [1, false, 42, 1], hihat: Array.from({ length: 50 }).fill(1) },
      bass: ['A1', 'oops', 'C#2', 'D4', null],
      bassWave: 'noise',
      lead: { patternId: 'oops', on: 'false', root: 'Z9' },
      fx: { delay: { time: Infinity, send: 2, feedback: 1 }, reverb: { send: -1 } },
      mutes: { kick: true, snare: 'yes', noise: true },
    })
    expect(state).toMatchObject({
      bpm: 180,
      swing: 0,
      bassWave: 'triangle',
      lead: defaultState().lead,
      mutes: { kick: true },
      fx: { delay: { time: defaultState().fx.delay.time, send: 1, feedback: 0.9 }, reverb: { send: 0 } },
    })
    expect(Object.keys(state.mutes)).toEqual(['kick'])
    expect(state.drums.kick.slice(0, 5)).toEqual([1, 0, 0, 1, 0])
    expect(state.drums.kick).toHaveLength(32)
    expect(state.drums.hihat).toHaveLength(32)
    expect(state.bass.slice(0, 5)).toEqual(['A1', null, 'C#2', null, null])
    expect(state.bass).toHaveLength(32)
  })

  it('uses defaults for missing fields, unsupported versions and non-objects', () => {
    for (const value of [undefined, 123, null, [], {}, { v: 2, bpm: 77 }])
      expect(validateState(value)).toEqual(defaultState())
  })

  it('accepts every note and pattern offered by the controls', () => {
    for (const note of BASS_NOTES)
      expect(validateState({ bass: [note] }).bass[0]).toBe(note)
    for (const root of LEAD_ROOTS)
      expect(validateState({ lead: { root } }).lead.root).toBe(root)
    for (const patternId of ARP_PATTERNS)
      expect(validateState({ lead: { patternId } }).lead.patternId).toBe(patternId)
  })

  it('gives all soloed lanes priority over mutes', () => {
    const state = defaultState()
    state.mutes.kick = true
    state.solos.bass = false
    expect(laneAudible(state, 'kick')).toBe(false)
    expect(laneAudible(state, 'snare')).toBe(true)
    state.solos.kick = true
    state.solos.lead = true
    expect(laneAudible(state, 'kick')).toBe(true)
    expect(laneAudible(state, 'lead')).toBe(true)
    expect(laneAudible(state, 'snare')).toBe(false)
  })
})
