import { describe, expect, it } from 'vitest'
import { PRESETS } from './presets'
import { DRUM_LANES, laneAudible, validateState } from './state'

describe('groovebox presets', () => {
  it.each(Object.entries(PRESETS))('%s has two distinct playable bars that survive sharing', (_, preset) => {
    expect(validateState(preset)).toEqual(preset)
    expect(DRUM_LANES.some(lane => laneAudible(preset, lane) && preset.drums[lane].includes(1))).toBe(true)
    const lanes = [...Object.values(preset.drums), preset.bass]
    expect(lanes.some(lane => lane.slice(0, 16).some((step, index) => step !== lane[index + 16]))).toBe(true)
  })

  it('starts House on A1 and keeps the Boom Bap lead silent', () => {
    expect(PRESETS.House.bass).toContain('A1')
    expect(PRESETS.House.lead.on).toBe(true)
    expect(PRESETS['Boom Bap'].lead.on).toBe(false)
    expect(PRESETS.Breaks.lead.patternId).toBe('updown')
  })
})
