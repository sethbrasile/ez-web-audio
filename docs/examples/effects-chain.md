---
title: Effects Chain - Web Audio Signal Processing Pipeline
description: Build and tweak an audio effects chain with delay, reverb, compressor, and EQ. Toggle effects on/off, adjust parameters, and reorder effects in the signal path.
---

# Effects Chain

Press Play to hear a four-note plucked pattern. Bypass the delay to hear which notes are echoes, then try the sustained oscillator or looping audio file through the same chain.

<script setup>
import EffectsChainDemo from '../.vitepress/theme/components/EffectsChainDemo.vue'
</script>

<llm-exclude>
<EffectsChainDemo />
</llm-exclude>

<llm-only>

The demo lets you bypass, reorder and adjust four effects on a plucked pattern, a sustained oscillator or a looping audio file. Delay has time, feedback and mix controls. Reverb has decay, damping and mix controls. Compressor adjusts dynamics and EQ sets low, mid and high gain.

</llm-only>

## How It Works

The pattern uses a gain node to open and close each pluck before it reaches the first effect. The delay can repeat a note after the pluck ends, and the reverb can ring into the next step.

```
Source → Effect 1 → Effect 2 → Effect 3 → Effect 4 → Output
```

The library connects effects in the order you add them. Put the compressor before the reverb to compress the incoming notes, or after it to compress the notes and their reflections together.

### Building a Chain

Call `startChain()` from a Play button’s click handler. Keep the returned source and effects for the bypass, reorder and cleanup operations below.

<!-- typecheck -->

```typescript
import {
  createCompressor,
  createDelay,
  createEQ,
  createOscillator,
  createReverb,
} from 'ez-web-audio'

export async function startChain() {
  const source = await createOscillator({ frequency: 440, type: 'sawtooth', gain: 0.12 })

  const delay = createDelay({ time: 0.3, feedback: 0.4, mix: 0.3 })
  const reverb = createReverb({ decay: 2.5, mix: 0.35 })
  const compressor = createCompressor({ threshold: -24, ratio: 4 })
  const eq = createEQ({ low: 0, mid: 0, high: 2 })

  // Effects are connected in array order
  source.addEffects([delay, reverb, compressor, eq])
  await source.play()
  return { source, delay, reverb, compressor, eq }
}
```

### Bypassing an Effect

```typescript
delay.bypass = true // Dry signal passes through unaffected
delay.bypass = false // Effect re-enters the signal chain
```

### Reordering Effects

To move one effect, remove it and insert it at its new index.

```typescript
// The delay stays first, followed by compressor, reverb and EQ.
source.removeEffect(compressor)
source.addEffect(compressor, 1)
```

### Cleanup

```typescript
source.dispose() // Stops playback and disposes the effects attached to the source
```

## Effect Parameters

| Effect | Key Parameters | Notes |
|--------|---------------|-------|
| **Delay** | `time` (0.05–1s), `feedback` (0–0.9), `mix` (0-1) | Higher feedback = longer echo tail |
| **Reverb** | `decay` (seconds), `damping` (0–1), `mix` (0–1) | Simulates room reflections |
| **Compressor** | `threshold` (dBFS), `ratio` (N:1) | Reduces dynamic range |
| **EQ** | `low`, `mid`, `high` (dB gain) | Three-band shelving/peak EQ |

## Further Reading

- [LFO — One Knob, Three Effects](/examples/lfo-modulation) -- add tremolo or filter sweep to a signal in the chain
- [Audio Routing](/examples/audio-routing) -- custom routing beyond the linear chain
- [Effects](/examples/effects) -- individual effect deep-dives
