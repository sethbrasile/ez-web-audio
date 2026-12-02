---
title: JavaScript Drum Machine - Step Sequencer with Web Audio
description: Build a drum machine step sequencer with the Web Audio API. Interactive demo with kick, snare, and hi-hat patterns at configurable BPM.
---

<script setup>
import DrumMachine from '../.vitepress/theme/components/DrumMachine.vue'
</script>

# Drum Machine

Create rhythmic patterns with a step sequencer using the BeatTrack API.

<llm-exclude>
<DrumMachine />
</llm-exclude>

<llm-only>

Step sequencer drum machine with kick, snare, and hi-hat tracks. 16-step grid with clickable cells, BPM slider, and visual playhead highlighting the current beat.

</llm-only>

## How to Use

- **Click cells** to toggle beats on/off in the 16-step grid
- **Press Play** to hear your pattern loop
- **Adjust BPM** with the slider (60-200 BPM)
- **Visual playhead** highlights the current beat in sync with audio

## Quick Start

Call `startKick()` from a Play button’s click handler. This pattern hits the kick on the first sixteenth note of each beat and leaves three rests before the next hit.

<!-- typecheck -->

```typescript
import { createBeatTrack } from 'ez-web-audio'

export async function startKick(sampleUrl: string) {
  const kick = await createBeatTrack([sampleUrl], { numBeats: 16 })
  kick.setPattern([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0])
  kick.playActiveBeats(120, 1 / 16)
  return kick
}
```

Use the URL of a kick sample your app serves, such as `/audio/drum-samples/kick1.wav` for a copy of this site’s [kick drum](/audio/drum-samples/kick1.wav). Keep the returned track so the Stop button can call `kick.stop()`. Call `kick.dispose()` when removing the instrument.

## Visual Sync

The playhead highlighting in the demo above works because each Beat object has properties that auto-toggle on the scheduler's timeline:

| Property | When true | Use for |
|---|---|---|
| `beat.currentTimeIsPlaying` | This beat's time slot is active (playing or resting) | Playhead indicator on all steps |
| `beat.isPlaying` | This beat is producing sound right now | Highlight only when sound plays |

Both reset to `false` automatically after `duration` ms (default 100ms). No manual bookkeeping needed.

## Full Vue Example

`useBeatTrack()` supplies reactive beats to a Vue template. Bind a step button’s pressed state to `beat.active` and its playhead highlight to `beat.currentTimeIsPlaying`. The [complete Vue component](/examples/drum-machine-vue#complete-example) includes the editable grid, first-click loading and cleanup on unmount.

## Advanced: Event-Based Sync

A standalone `BeatTrack` emits a `beat` event for every step. Use `event.detail.beatIndex` to move the highlight and `event.detail.active` to distinguish a hit from a rest. The [vanilla TypeScript example](/examples/drum-machine-vanilla#build-a-step-row) updates the buttons in its own row.

## Round-Robin Playback

For a little variation between hits, pass several recordings of the same drum to `createBeatTrack()`. The demo cycles through `kick1.wav`, `kick2.wav` and `kick3.wav` in the `audio/drum-samples` directory. Each active step advances to the next recording.

## Integration Pattern Examples

These pages build on the drum machine concept with full implementations showing different UI sync approaches:

- **[Vue Reactive Pattern](/examples/drum-machine-vue)** — Beat properties drive UI directly via `useBeatTrack()`. No event listeners needed for visual sync. Includes mute/solo controls demonstrating direct Beat property manipulation.
- **[Vanilla TS Events](/examples/drum-machine-vanilla)** — `track.on('beat', ...)` drives DOM updates. Framework-agnostic pattern for React, vanilla JS, or any environment without reactive proxies.

## API Reference

| Method / Property | Description |
|---|---|
| `createBeatTrack(urls, { numBeats })` | Create a step sequencer with sample variations |
| `beats[i].active` | Toggle individual beats on/off |
| `playActiveBeats(bpm, noteValue)` | Loop the pattern, sounding its active steps |
| `playBeats(bpm, noteValue)` | Play every step |
| `stop()` | Stop and reset to beginning |
| `pause()` / `resume()` | Pause/resume from current position |
| `setTempo(bpm)` | Change tempo while playing |
| `gain` | Track volume (0 to 1) |
| `on('beat', fn)` | Beat event with `{ beatIndex, active, time }` |
| `on('stop', fn)` | Fired when `stop()` is called |

## Next Steps

- [Sampled Drum Kit](/examples/sampled-drum-kit) — one-shot drum pad triggering
- [Timing & Scheduling](/examples/timing) — precision scheduling deep-dive
- [Synth Drum Kit](/examples/synth-drum-kit) — synthesized percussion
