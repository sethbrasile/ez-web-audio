import { frequencyMap } from 'ez-web-audio'

const minorPentatonic = [0, 3, 5, 7, 10, 12]
const patterns: Record<string, number[]> = {
  up: minorPentatonic,
  down: [...minorPentatonic].reverse(),
  updown: [...minorPentatonic, 10, 7, 5, 3],
}

export function noteFrequency(note: string): number {
  return frequencyMap[note as keyof typeof frequencyMap]
}

export function arpFrequency(root: string, patternId: string, eighth: number): number {
  const offsets = patterns[patternId] ?? patterns.up
  return noteFrequency(root) * 2 ** (offsets[eighth % offsets.length] / 12)
}
