[![npm version](https://img.shields.io/npm/v/ez-web-audio.svg)](https://www.npmjs.com/package/ez-web-audio)
[![CI](https://img.shields.io/github/actions/workflow/status/sethbrasile/ez-web-audio/ci.yml?label=CI)](https://github.com/sethbrasile/ez-web-audio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

# EZ Web Audio

A TypeScript library that makes the Web Audio API easy to use. No dependencies.

EZ Web Audio wraps the Web Audio API with a simpler, more intuitive interface. It covers sound playback, music tracks with pause/seek/position tracking, synthesizers with filters and ADSR envelopes, drum machines, samplers, audio sprites, effects chains, and soundfont support. Originally [Ember Audio](https://sethbrasile.github.io/ember-audio), it has been rewritten as a framework-agnostic TypeScript library that works with any frontend stack.

## Installation

```bash
npm install ez-web-audio
```

The docs demonstrate the upcoming 0.2.0 packages. Try the six-lane sequencer in your browser, edit its steps, and copy the link to share the pattern. [Play the Groovebox](https://sethbrasile.github.io/ez-web-audio/examples/groovebox)

React hooks and Vue composables load audio on the first user gesture and handle teardown when a component unmounts. [React example](https://sethbrasile.github.io/ez-web-audio/examples/react-integration) · [Vue example](https://sethbrasile.github.io/ez-web-audio/examples/drum-machine-vue)

## Quick Start

Call the playback examples from a click or key press. Replace each sample URL with a file served by your application.

### Play a Sound

<!-- typecheck -->

```typescript
import { createSound } from 'ez-web-audio'

const click = await createSound('click.mp3')
click.play()
```

Calling `play()` again retriggers the clip. To let two hits overlap, play them on separate `Sound` instances.

### Music Track with Controls

<!-- typecheck -->

```typescript
import { createTrack } from 'ez-web-audio'

const song = await createTrack('song.mp3')
await song.play()

// Call these from your player controls.
export const pause = () => song.pause()
export const resume = () => song.resume()
export const jumpToChorus = () => song.seek(30).as('seconds')
export const positionLabel = () => song.position.string
```

### Synthesizer

<!-- typecheck -->

```typescript
import { createOscillator } from 'ez-web-audio'

const synth = await createOscillator({
  frequency: 440,
  type: 'sine',
  envelope: { attack: 0.01, decay: 0.3, sustain: 0.4, release: 0.5 },
})

synth.playFor(1)
```

## Migrating Howler sprites

Pass your existing `sprite` map to `createSprite()` with the URL of its audio file. The tuples keep their Howler units of offset and duration in milliseconds.

<!-- typecheck -->

```typescript
import { createSprite } from 'ez-web-audio'

const effects = await createSprite('/audio/effects.mp3', {
  sprite: { chime: [0, 300], fanfare: [1000, 750] },
})
effects.play('chime')
```

## Features

- One-shot sound effects
- Music tracks (pause, resume, seek, position tracking)
- Synthesizer (oscillators with sine/square/sawtooth/triangle waves)
- ADSR envelopes (attack, decay, sustain, release)
- Effects chain (filters, gain effects, custom effects with bypass)
- Drum machine, a shared transport clock and musical-time sequences
- Sampler (round-robin playback for natural variation)
- Audio sprites (named segments from a single audio file)
- Soundfont support (load and play instrument samples)
- Batch loading with progress tracking
- Synchronized playback (playTogether)
- PolySynth voices, granular playback, LFO modulation and crossfading
- Zero dependencies
- Full TypeScript support with detailed type exports

## ESM Only

This package is ESM-only. It requires Node.js 18+ or a modern bundler (Vite, Webpack 5+, Rollup, esbuild). If using TypeScript, set `"moduleResolution": "bundler"` or `"node16"` in your `tsconfig.json`.

## Documentation

Full documentation is available at **https://sethbrasile.github.io/ez-web-audio**

The docs site includes:
- Getting started guide
- Core concepts and architecture overview
- Full API reference with type signatures
- Interactive examples and demos
- A plain-text [documentation index](https://sethbrasile.github.io/ez-web-audio/llms.txt) and [complete guide and API text](https://sethbrasile.github.io/ez-web-audio/llms-full.txt)

## License

[MIT](LICENSE)
