---
title: Groovebox
aside: false
description: Program a two-bar pattern with four drum lanes, bass and a lead arpeggio. Adjust swing and effects as it plays, then share the pattern by URL.
---

<script setup>
import GrooveboxDemo from '../.vitepress/theme/components/GrooveboxDemo.vue'
</script>

# Groovebox

Press Play to hear the House pattern. Switch on a kick between two beats, then increase Swing to hear the offbeat move later.

<llm-exclude>

<GrooveboxDemo />

</llm-exclude>

<llm-only>

The Groovebox loops 32 sixteenth notes. Each drum cell toggles a hit. Choose a bass note before placing it in the grid, or switch on the lead to play an arpeggio. Solo a lane to hear an edit in isolation. Share captures the current pattern and controls in the URL.

</llm-only>

## How the pattern plays

One transport keeps the six lanes together. Each column represents a sixteenth note, so step 0 falls on beat 0 and step 6 falls halfway between beats 1 and 2. A sequence callback receives the time the note should sound on the audio clock.

Here’s a one-lane version. Call `startPattern` from a Play button with the URL of a kick sample. Call the function it returns when the listener presses Stop.

<!-- typecheck -->

```typescript
import { createSequence, createSound, createTransport } from 'ez-web-audio'

export async function startPattern(kickUrl: string) {
  const kick = await createSound(kickUrl)
  const transport = await createTransport({ bpm: 124 })
  const sequence = createSequence(transport, { length: '2m', loop: true })

  for (const step of [0, 4, 8, 12, 16, 20, 24, 27, 28]) {
    sequence.at(step / 4, time => kick.playAt(time))
  }
  transport.start()

  return () => {
    transport.stop()
    sequence.dispose()
    transport.dispose()
    kick.dispose()
  }
}
```

Explore [Transport and Sequencer](/examples/transport-sequencer) to change how notes fall against the beat, or try the [Effects Chain](/examples/effects-chain) to hear how delay and reverb shape a repeating phrase.
