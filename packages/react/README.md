# @ez-web-audio/react

React hooks for [ez-web-audio](https://sethbrasile.github.io/ez-web-audio) — reactive wrappers around the core library.

The hooks return `instance`, `loading`, `error`, `load`, and `reset`. Call `load()` from a click or key press to create the audio graph. Rendering a component on the server does not initialize audio.

The bindings target the 0.2.0 core. Until the packages are published, you can run the [standalone React example](https://sethbrasile.github.io/ez-web-audio/examples/react-integration).

```sh
npm install ez-web-audio @ez-web-audio/react
```

## Usage

This button plays a half-second A4 on the first click. Later clicks reuse the oscillator.

<!-- typecheck -->

```tsx
import { useCleanup, useOscillator } from '@ez-web-audio/react'

export function ToneButton() {
  const { loading, error, load } = useOscillator()
  const { register } = useCleanup()

  async function playTone() {
    const tone = await load({ frequency: 440, type: 'sine', gain: 0.2 })
    register(tone).playFor(0.5)
  }

  return (
    <>
      <button type="button" disabled={loading} onClick={() => playTone().catch(() => {})}>
        {loading ? 'Starting…' : 'Play A4'}
      </button>
      {error && <p role="alert">{error.message}</p>}
    </>
  )
}
```

`load()` stores a factory failure in `error` and rejects its promise. The button displays that error below the control. `register()` gives the hook ownership of cleanup on unmount. Use `reset()` to discard the current instance and load another. If an earlier load completes after reset, its promise rejects with `AbortError`.

## Hooks

| Hook | Wraps |
|---|---|
| `useSound` | `createSound` |
| `useTrack` | `createTrack` |
| `useOscillator` | `createOscillator` |
| `useSampler` | `createSampler` |
| `usePolySynth` | `createPolySynth` |
| `useGrainPlayer` | `createGrainPlayer` |
| `useLFO` | `createLFO` |
| `useTransport` | `createTransport` |
| `useSequence` | `createSequence` |
| `useAnalyzer` | `createAnalyzer` |
| `useFont` | `createFont` |
| `useSprite` | `createSprite` |
| `useLayeredSound` | `createLayeredSound` |
| `useWhiteNoise` | `createWhiteNoise` |
| `useBeatTrack` | `createBeatTrack` (see reactivity caveat below — unlike the Vue composable, `Beat` mutations do **not** trigger re-renders) |
| `useAudioContext` | `initAudio` — `{ ready, init }` |
| `useCleanup` | disposal on unmount — `{ register, disposeAll }` |

`createFactoryHook` is also exported for wrapping custom async factories with the same shape.

## `useBeatTrack` reactivity caveat

Unlike the Vue composable (which defaults `wrapWith` to Vue's `reactive()`), `useBeatTrack` does **not** wrap `Beat` objects in anything — React has no built-in equivalent of Vue's `reactive()` proxy that would let mutations on a `Beat` instance (`active`, `isPlaying`, `currentTimeIsPlaying`, ...) automatically trigger a re-render. `beatTrack.beats` stays an array of plain `Beat` instances; mutating one directly will **not** update your UI.

To reflect `BeatTrack` playback state in React, either:

- Poll `beatTrack.beats` on a `requestAnimationFrame` loop and copy the fields you care about into `useState`, or
- Subscribe to the library's `beat` event and call `setState` from the listener.

```tsx
useEffect(() => {
  if (!beatTrack)
    return
  const handleBeat = () => setTick(t => t + 1) // force a re-render on each beat
  beatTrack.on('beat', handleBeat)
  return () => {
    beatTrack.off('beat', handleBeat)
  }
}, [beatTrack])
```
