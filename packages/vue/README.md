# @ez-web-audio/vue

Vue 3 composables for [ez-web-audio](https://sethbrasile.github.io/ez-web-audio) — reactive wrappers around the core library.

Factory composables expose `instance`, `loading`, and `error` as refs. Call `load()` inside a browser gesture to create an instrument and `reset()` to replace it. A component can render on the server before either call.

The bindings target the 0.2.0 core. You can try them now in the [Vue drum machine](https://sethbrasile.github.io/ez-web-audio/examples/drum-machine-vue).

```sh
npm install ez-web-audio @ez-web-audio/vue
```

## Usage

The first press starts a half-second tone. Subsequent presses reuse the instrument, and navigating away disposes it.

<!-- typecheck -->

```vue
<script setup lang="ts">
import { useCleanup, useOscillator } from '@ez-web-audio/vue'

const { loading, error, load } = useOscillator()
const { register } = useCleanup()

async function playTone() {
  try {
    const tone = await load({ note: 'A4', type: 'triangle', gain: 0.2 })
    register(tone).playFor(0.5)
  }
  catch {
    // load() exposes its error to the template below.
  }
}
</script>

<template>
  <button type="button" :disabled="loading" @click="playTone">
    {{ loading ? 'Starting…' : 'Play A4' }}
  </button>
  <p v-if="error" role="alert">
    {{ error.message }}
  </p>
</template>
```

`useCleanup()` calls `stop()` and `dispose()` on registered instances when their component unmounts. A pending load that finishes after a reset discards its resource and rejects with `AbortError`.

## Composables

| Composable | Wraps |
|---|---|
| `useSound` | `createSound` |
| `useTrack` | `createTrack` |
| `useOscillator` | `createOscillator` |
| `useSampler` | `createSampler` |
| `usePolySynth` | `createPolySynth` |
| `useGrainPlayer` | `createGrainPlayer` |
| `useLFO` | `createLFO` |
| `useTransport` | `createTransport` |
| `useBeatTrack` | `createBeatTrack` (+ injects `wrapWith: reactive` so `Beat` state is reactive in templates; pass your own `wrapWith` to override) |
| `useAnalyzer` | `createAnalyzer` |
| `useFont` | `createFont` |
| `useSequence` | `createSequence` |
| `useSprite` | `createSprite` |
| `useLayeredSound` | `createLayeredSound` |
| `useWhiteNoise` | `createWhiteNoise` |
| `useEnsureLoaded` | Coordinate first-use loading and ignore completions after unmount |
| `useAudioContext` | `initAudio` — `{ ready, init }` |
| `useCleanup` | disposal on unmount — `{ register, disposeAll }` |

`createFactoryComposable` is also exported for wrapping custom async factories with the same shape.
