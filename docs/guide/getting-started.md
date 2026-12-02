---
title: Getting Started with EZ Web Audio - JavaScript Audio Library
description: Learn how to install and use EZ Web Audio to play sounds, create synthesizers, and build audio applications in JavaScript and TypeScript. Quick setup guide with code examples.
---

# Getting Started

Get up and running with EZ Web Audio in under 5 minutes.

## Installation

::: code-group
```bash [pnpm]
pnpm add ez-web-audio
```

```bash [npm]
npm install ez-web-audio
```

```bash [yarn]
yarn add ez-web-audio
```
:::

## Your First Sound

Play a sound file with just a few lines of code:

<!-- typecheck -->

```typescript
import { createSound } from 'ez-web-audio'

document.querySelector('button')?.addEventListener('click', async () => {
  const sound = await createSound('/sounds/click.mp3')
  sound.play()
})
```

### Loading from Other Sources

`createSound()` and `createTrack()` also accept `ArrayBuffer`, `Blob`, or `File` inputs — not just URL strings. This is useful for file uploads, drag-and-drop, or pre-fetched data:

```typescript
// From a file input
input.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files![0]
  const sound = await createSound(file)
  sound.play()
})

// From a pre-fetched ArrayBuffer
const buffer = await fetch('/sounds/click.mp3').then(r => r.arrayBuffer())
const sound = await createSound(buffer)
```

The `AudioInput` type (`string | ArrayBuffer | Blob | File`) is exported for use in your own function signatures.

### AudioContext & User Interaction

Browsers require a user interaction (click, tap, keypress) before playing audio.
This is a security feature to prevent auto-playing sounds. EZ Web Audio handles
this automatically — the AudioContext is created lazily when you first call a
factory function like `createSound()` or `createOscillator()`.

::: tip
You don't need to call `initAudio()`. The library creates and manages the
AudioContext automatically. Just make sure your first audio call happens inside
a user interaction handler (click, tap, keypress).
:::

::: details Advanced: Explicit initialization
If you want explicit control over initialization timing (e.g., pre-warming
the context on a loading screen), you can call `initAudio()`. The same
AudioContext is shared across the entire library — calling `initAudio()`
early just ensures it's ready before any sound is created.

<!-- typecheck -->

```typescript
import { createSound, initAudio } from 'ez-web-audio'

document.querySelector('button')?.addEventListener('click', async () => {
  await initAudio() // Optional — for explicit control
  const sound = await createSound('/sounds/click.mp3')
  sound.play()
})
```
:::

## Playing Music Tracks

For longer audio files with pause/resume:

<!-- typecheck -->

```typescript
import { createTrack } from 'ez-web-audio'

let loading: ReturnType<typeof createTrack> | undefined
document.querySelector('#play')?.addEventListener('click', async () => {
  loading ??= createTrack('/music/song.mp3').catch((error) => {
    loading = undefined
    throw error
  })
  const track = await loading
  await track.play()
})
document.querySelector('#pause')?.addEventListener('click', () => loading?.then(track => track.pause()))
document.querySelector('#resume')?.addEventListener('click', () => loading?.then(track => track.resume()))
document.querySelector('#seek')?.addEventListener('click', () => loading?.then(track => track.seek(30).as('seconds')))
```

### Sound vs Track

| Feature | Sound | Track |
|---------|-------|-------|
| Use case | Short sounds (clicks, effects) | Music, long audio |
| Overlap | Use a separate Sound for each overlapping hit | One playback per Track |
| Pause/Resume | No | Yes |
| Seek | No | Yes |
| Position tracking | No | Yes |

## Generating Sounds

Create sounds from scratch with oscillators:

<!-- typecheck -->

```typescript
import { createOscillator } from 'ez-web-audio'

document.querySelector('button')?.addEventListener('click', async () => {
  const synth = await createOscillator({
    frequency: 440, // A4 note
    type: 'sine' // sine, square, sawtooth, or triangle
  })

  synth.play()

  // Stop after 1 second
  setTimeout(() => synth.stop(), 1000)
})
```

### With ADSR Envelope

For more natural-sounding synthesis, add an envelope:

```typescript
const piano = await createOscillator({
  frequency: 440,
  type: 'triangle',
  envelope: {
    attack: 0.01, // Quick attack
    decay: 0.3, // Decay over 0.3 seconds
    sustain: 0.4, // Sustain at 40% volume
    release: 0.5 // Fade out over 0.5 seconds
  }
})

piano.play()
// Call stop() to trigger the release phase
piano.stop()
```

## Controlling Volume and Pan

All sounds support gain (volume) and pan (stereo position):

```typescript
const sound = await createSound('/sounds/effect.mp3')

// Set volume to 50%
sound.changeGainTo(0.5)

// Pan to the left
sound.changePanTo(-1) // -1 = left, 0 = center, 1 = right

sound.play()
```

### Scheduled Parameter Changes

You can also schedule parameter changes relative to play time:

```typescript
const sound = await createSound('/sounds/whoosh.mp3')

// Fade in over 1 second
sound.onPlaySet('gain').to(0).endingAt(1, 'exponential')

sound.play() // Starts silent, fades in
```

## Adding Effects

Apply effects like filters to shape your sound:

<!-- typecheck -->

```typescript
import { createFilterEffect, createSound } from 'ez-web-audio'

const sound = await createSound('/sounds/vocal.mp3')

// Create a lowpass filter (no AudioContext needed)
const filter = createFilterEffect('lowpass', {
  frequency: 800, // Cut frequencies above 800Hz
  q: 1.0 // Resonance
})

sound.addEffect(filter)
sound.play() // Sound plays through the filter
```

### Built-in Effects

EZ Web Audio includes five built-in effects that work with any sound:

<!-- typecheck -->

```typescript
import { createDelay, createReverb, createSound } from 'ez-web-audio'

const guitar = await createSound('/sounds/guitar.mp3')

// Add delay and reverb
const delay = createDelay({ time: 0.3, feedback: 0.4, mix: 0.3 })
const reverb = createReverb({ decay: 2.0, mix: 0.2 })

guitar.addEffect(delay)
guitar.addEffect(reverb)
guitar.play()
```

Available effects: `createDelay`, `createReverb`, `createDistortion`, `createCompressor`, `createEQ`. All support wet/dry mix and bypass.

## Polyphonic Synth

Play multiple notes simultaneously with PolySynth:

<!-- typecheck -->

```typescript
import { createPolySynth } from 'ez-web-audio'

const synth = await createPolySynth({
  type: 'sawtooth',
  maxVoices: 8,
  envelope: { attack: 0.01, decay: 0.3, sustain: 0.4, release: 0.5 }
})

// Play a chord
synth.play({ frequency: 261.6 }) // C4
synth.play({ frequency: 329.6 }) // E4
synth.play({ frequency: 392.0 }) // G4
```

## Transport & Sequencing

Sync multiple BeatTracks to a shared clock:

<!-- typecheck -->

```typescript
import { createBeatTrack, createTransport } from 'ez-web-audio'

const transport = await createTransport({ bpm: 120, timeSignature: [4, 4] })

const kick = await createBeatTrack(['/sounds/kick.wav'], { numBeats: 4 })
const hihat = await createBeatTrack(['/sounds/hihat.wav'], { numBeats: 8 })

kick.setPattern([1, 0, 1, 0])
hihat.setPattern([1, 1, 1, 1, 1, 1, 1, 1])

kick.syncTo(transport, { noteType: 1 / 4 })
hihat.syncTo(transport, { noteType: 1 / 8 })

transport.start() // Both tracks play in sync
```

Schedule callbacks at musical time divisions with Sequence:

<!-- typecheck -->

```typescript
import { createSequence, createSound, createTransport, Sound } from 'ez-web-audio'

const transport = await createTransport({ bpm: 120 })
const firstBell = await createSound('/sounds/bell.mp3')
const secondBell = new Sound(firstBell.audioContext, firstBell.audioBuffer)

const seq = createSequence(transport, { length: '2m', loop: true })
seq.at('1:1:0', time => firstBell.playAt(time))
seq.at('2:1:0', time => secondBell.playAt(time))

transport.start()
```

## Preloading Audio

For responsive applications, preload audio files before they're needed:

<!-- typecheck -->

```typescript
import { createSound, isPreloaded, preload } from 'ez-web-audio'

// Preload during app initialization
await preload(['/sounds/click.mp3', '/sounds/whoosh.mp3'])

// Later, sounds load instantly from cache
if (isPreloaded('/sounds/click.mp3')) {
  const sound = await createSound('/sounds/click.mp3') // Uses cached data
  sound.play()
}
```

### Batch Loading

Load multiple sounds at once with progress tracking:

<!-- typecheck -->

```typescript
import { createSounds } from 'ez-web-audio'

const sounds = await createSounds(
  ['/sounds/click.mp3', '/sounds/whoosh.mp3', '/sounds/ding.mp3'],
  (loaded, total) => console.log(`Loaded ${loaded}/${total}`)
)
```

## Complete Example

Here's a complete example combining multiple features:

<!-- typecheck -->

```typescript
import { createDelay, createOscillator, createSound, createTrack } from 'ez-web-audio'

const start = document.querySelector<HTMLButtonElement>('#start')!
start.onclick = async () => {
  start.disabled = true
  const resources: { dispose: () => void }[] = []
  try {
    const click = await createSound('/sounds/click.mp3')
    resources.push(click)
    click.changeGainTo(0.5)

    const music = await createTrack('/music/background.mp3')
    resources.push(music)
    music.changeGainTo(0.3)
    music.addEffect(createDelay({ time: 0.25, feedback: 0.3, mix: 0.15 }))

    const notification = await createOscillator({
      frequency: 880,
      type: 'sine',
      envelope: { attack: 0.01, decay: 0.1, sustain: 0, release: 0.1 }
    })
    resources.push(notification)
    await music.play()

    document.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => click.play())
    })
    document.getElementById('notify')?.addEventListener('click', () => notification.playFor(0.2))
    document.getElementById('pause')?.addEventListener('click', () => music.pause())
    document.getElementById('resume')?.addEventListener('click', () => music.resume())
  }
  catch (error) {
    for (const resource of resources) resource.dispose()
    start.disabled = false
    console.error('Could not start audio', error)
  }
}
```

## Next Steps

- [Core Concepts](/guide/concepts) - Understand the library architecture
- [Transport & Sequencing](/guide/transport) - Sync tracks with a shared clock
- [PolySynth](/guide/poly-synth) - Polyphonic synthesizer with voice management
- [GrainPlayer](/guide/grain-player) - Granular synthesis from audio buffers
- [LFO](/guide/lfo) - Modulate parameters with low-frequency oscillators
- [Interactive Examples](/examples/) - Try features in your browser
- [API Reference](/api/) - Complete documentation
