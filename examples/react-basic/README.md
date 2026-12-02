# react-basic-example

A minimal Vite + React + TypeScript app demonstrating [`@ez-web-audio/react`](https://www.npmjs.com/package/@ez-web-audio/react), the React hooks binding for [`ez-web-audio`](https://www.npmjs.com/package/ez-web-audio).

It shows three of the package's factory hooks, each initializing audio lazily on the user's first interaction (no "Load" button, per the library's demo conventions):

- **`useSound`** — one-shot playback of a short audio clip.
- **`useOscillator`** — play/stop toggle for a synthesized tone (sawtooth A4 with an ADSR envelope).
- **`usePolySynth`** — a three-key mini keyboard (C4/E4/G4) using `synth.play()` / `VoiceHandle.stop()` for polyphonic notes.

All three use `useCleanup().register(...)` so audio instances are stopped and disposed automatically on unmount.

## Running

To play the example before version 0.2.0 is on npm, run `pnpm install --frozen-lockfile` and `pnpm dev` from the repository root. Open the React Integration example in the docs.

For a standalone copy after the packages are published:

```bash
npm install
npm run dev
```

Then open the printed local URL and click a button — that first click both loads the audio and satisfies the browser's user-gesture requirement for creating an `AudioContext`.

## Notes

- The standalone app requests the core and React packages from npm. The docs build uses the same entry point with the workspace packages.
- The standalone app loads the click sample from the hosted docs. The embedded example uses the copy served alongside it.
