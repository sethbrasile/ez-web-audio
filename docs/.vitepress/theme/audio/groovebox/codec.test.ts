import { describe, expect, it } from 'vitest'
import { decodeState, encodeState, stateFromLocation, stateToHash } from './codec'
import { defaultState, validateState } from './state'

describe('shareable groovebox URLs', () => {
  it('round-trips edits and the mix in a URL-safe unpadded fragment', () => {
    const state = validateState({
      bpm: 98,
      bass: ['A1', 'C#2'],
      drums: { kick: [0, 1, 1, 0, 1] },
      mutes: { kick: true },
      solos: { lead: true },
      lead: { patternId: 'down', root: 'G4' },
      fx: { delay: { time: 0.625, send: 0.45 }, reverb: { send: 0.8 } },
    })
    expect(encodeState(state)).toMatch(/^[\w-]+$/)
    expect(decodeState(encodeState(state))).toEqual(state)
    expect(stateFromLocation(stateToHash(state))).toEqual(state)
  })

  it('repairs malformed and unsupported links and ignores ordinary anchors', () => {
    for (const hash of ['#gb=', '#gb=!', '#gb=a', '#gb=bnVsbA'])
      expect(stateFromLocation(hash)).toEqual(defaultState())
    for (const hash of ['', '#how-it-works', '#other=gb=', '#gb-other=123'])
      expect(stateFromLocation(hash)).toBeNull()
    expect(decodeState(btoa('{"bpm":999}')).bpm).toBe(180)
  })
})
