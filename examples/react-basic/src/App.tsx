import type { PolySynth, VoiceHandle } from 'ez-web-audio'
import type { ReactElement } from 'react'
import { useCleanup, useOscillator, usePolySynth, useSound } from '@ez-web-audio/react'
import { frequencyMap } from 'ez-web-audio'
import { useEffect, useRef, useState } from 'react'

// Absolute URL because this app is standalone (not served alongside the
// ez-web-audio docs site, which hosts its demo assets under /audio/).
const CLICK_URL = import.meta.env.VITE_CLICK_URL || 'https://sethbrasile.github.io/ez-web-audio/audio/click.mp3'

const KEYS: { note: string, frequency: number }[] = [
  { note: 'C4', frequency: frequencyMap.C4 },
  { note: 'E4', frequency: frequencyMap.E4 },
  { note: 'G4', frequency: frequencyMap.G4 },
]

/**
 * Section 1 — one-shot playback with `useSound`.
 *
 * `useSound` gives back the uniform `{ instance, loading, error, load, reset }`
 * shape shared by every factory hook in @ez-web-audio/react. Nothing loads
 * until the button is pressed — that first click is also what satisfies the
 * browser's "audio needs a user gesture" requirement.
 */
// #region click-sound
function ClickSound(): ReactElement {
  const { instance, loading, error, load } = useSound()
  const cleanup = useCleanup()
  const [playbackError, setPlaybackError] = useState('')

  async function handleClick(): Promise<void> {
    try {
      setPlaybackError('')
      const sound = instance ?? cleanup.register(await load(CLICK_URL))
      await sound.play()
    }
    catch (err) {
      setPlaybackError(err instanceof Error ? err.message : 'Could not play the sample.')
    }
  }

  return (
    <section>
      <h2>useSound — one-shot playback</h2>
      <button type="button" onClick={handleClick} disabled={loading}>
        {loading ? 'Loading…' : 'Play Click'}
      </button>
      {(error || playbackError) && <p role="alert">{error?.message ?? playbackError}</p>}
    </section>
  )
}

// #endregion click-sound

/**
 * Section 2 — `useOscillator` play/stop toggle.
 *
 * A sawtooth at A4 (440Hz) with a short ADSR envelope, matching the idiomatic
 * envelope shape used throughout the docs (see /examples/synthesis).
 */
// #region oscillator-toggle
function OscillatorToggle(): ReactElement {
  const { instance, loading, error, load } = useOscillator()
  const cleanup = useCleanup()
  const [playing, setPlaying] = useState(false)

  const [playbackError, setPlaybackError] = useState('')

  async function handleClick(): Promise<void> {
    try {
      setPlaybackError('')
      const osc = instance ?? cleanup.register(await load({
        frequency: 440,
        type: 'sawtooth',
        envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.3 },
      }))

      if (playing)
        await osc.stop()
      else
        await osc.play()
      setPlaying(!playing)
    }
    catch (err) {
      setPlaybackError(err instanceof Error ? err.message : 'Could not play the oscillator.')
    }
  }

  return (
    <section>
      <h2>useOscillator — play / stop</h2>
      <button type="button" onClick={handleClick} disabled={loading}>
        {loading ? 'Loading…' : playing ? 'Stop' : 'Play A4 Sawtooth'}
      </button>
      {(error || playbackError) && <p role="alert">{error?.message ?? playbackError}</p>}
    </section>
  )
}

// #endregion oscillator-toggle

/**
 * Section 3 — `usePolySynth` three-key mini keyboard.
 *
 * PolySynth has no built-in noteOn/noteOff API — instead `synth.play(...)`
 * returns a `VoiceHandle` per note, and `handle.stop()` releases that one
 * voice. Each pointer can release its note while the synth is loading.
 */
// #region mini-keyboard
function MiniKeyboard(): ReactElement {
  const { instance, error, load } = usePolySynth()
  const { register } = useCleanup()
  const presses = useRef(new Map<number, { voice?: VoiceHandle }>())
  useEffect(() => {
    const held = presses.current
    return () => held.clear()
  }, [])

  async function noteOn(pointerId: number, frequency: number): Promise<void> {
    const held = presses.current
    if (held.has(pointerId))
      return
    const press: { voice?: VoiceHandle } = {}
    held.set(pointerId, press)

    let synth: PolySynth
    try {
      synth = instance ?? register(await load({
        type: 'triangle',
        envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.3 },
      }))
    }
    catch {
      // The hook exposes the load failure in error for the alert below.
      if (held.get(pointerId) === press)
        held.delete(pointerId)
      return
    }

    // A later press can reuse the same pointer ID.
    if (held.get(pointerId) === press)
      press.voice = synth.play({ frequency })
  }

  function noteOff(pointerId: number): void {
    const press = presses.current.get(pointerId)
    presses.current.delete(pointerId)
    void press?.voice?.stop()
  }

  return (
    <section>
      <h2>usePolySynth — mini keyboard</h2>
      <div className="keyboard">
        {KEYS.map(({ note, frequency }) => (
          <button
            key={note}
            type="button"
            onPointerDown={event => noteOn(event.pointerId, frequency)}
            onPointerUp={event => noteOff(event.pointerId)}
            onPointerLeave={event => noteOff(event.pointerId)}
            onPointerCancel={event => noteOff(event.pointerId)}
          >
            {note}
          </button>
        ))}
      </div>
      {error && <p className="error">{error.message}</p>}
    </section>
  )
}
// #endregion mini-keyboard

export default function App(): ReactElement {
  return (
    <>
      <style>
        {`
          body { font-family: system-ui, sans-serif; max-width: 32rem; margin: 2rem auto; padding: 0 1rem; }
          section { margin-bottom: 2rem; }
          h1 { font-size: 1.25rem; }
          h2 { font-size: 1rem; color: #555; }
          button { font-size: 1rem; padding: 0.5rem 1rem; margin-right: 0.5rem; cursor: pointer; }
          .keyboard { display: flex; gap: 0.5rem; }
          .error { color: #c00; font-size: 0.875rem; }
        `}
      </style>
      <h1>ez-web-audio + React</h1>
      <p>
        Three hooks from
        {' '}
        <code>@ez-web-audio/react</code>
        {' '}
        — nothing loads or initializes audio until you press a button.
      </p>
      <ClickSound />
      <OscillatorToggle />
      <MiniKeyboard />
    </>
  )
}
