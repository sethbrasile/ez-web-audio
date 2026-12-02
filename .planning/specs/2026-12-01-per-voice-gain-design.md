# Per-voice gain for BaseSound: design

Date: 2026-12-01. Tracker: `ez-audio-32u.21` (this design), `ez-audio-32u.11` (the build).
Also resolves `ez-audio-32u.13` items 1 to 3. Prepares `ez-audio-bab` without deciding it.
Status: draft for Seth's approval.

## Why

Every `Sound`, `Track`, `SampledNote` and `Oscillator` has one gain node, and that one
`AudioParam` carries four unrelated things: the user's volume, per-play automation
(`onPlaySet`, `onPlayRamp`, `fadeIn`, `fadeOut`), the oscillator ADSR envelope, and the
oscillator's anti-click stop fade. A retriggered old source is rerouted through a
temporary release gain but still passes through the shared node.

Because the concerns share a param, every play has to "reset" it at onset
(`resetGainForPlayback`, `base-sound.ts:186`): cancel whatever is scheduled, then restore
the volume. That reset is the source of the defects in `ez-audio-32u.11`:

- A volume set between scheduling a play and its onset is overwritten at onset.
- A release or fade still in flight at the next onset is deleted, so the level snaps up.
- The old note's release is timed from the call, not the onset, so a same-instance
  mono line scheduled with lookahead has a gap before each note (`32u.13` item 3).

The seam was patched three times on 2026-12-01 (`78d1800`, `febfc19`, `23f4e08`) and
still has holes. Both showcase demos avoid it by creating a throwaway voice per
scheduled note (`use-groovebox.ts:73-81`, `TransportSequencerDemo.vue:298-306`).

`Sprite`, `GrainPlayer` and `PolySynth` already separate a per-note gain from a master
gain. This design brings `BaseSound` to the same shape.

## Goals

1. Volume is the user's alone. No library code writes to the volume param, and no play
   resets or restores it.
2. Each play owns its amplitude shape. Starting, ending or retriggering one play can
   never change the level of another.
3. Every library-driven fade can be interrupted at any time with no step in level, on
   browsers with and without `cancelAndHoldAtTime`.
4. Audible behaviour is proven by rendered audio, not by assertions on mock calls.

## Non-goals

- One `Sound` overlapping itself (`ez-audio-bab`). See "Left for a later design".
- Per-voice pan. Pan stays one node per instance.
- An anti-click fade for `Sound.stop()`. It stays a hard stop, as today.
- Creating voice nodes lazily or pooling them.
- Event semantics beyond what is listed under "Behaviour changes". `ez-audio-32u.10`
  (Track `'stop'` event) is a separate fix and lands first.

## Anti-goals

- Any reset, restore or "undo the last fade" step at play time.
- Any library write to `gainNode.gain` outside the user's own volume setters.
- A fallback path that estimates a param's value instead of computing it exactly.
- Mock-call tests offered as the proof that something sounds right.

## Constraints

- No new runtime dependencies.
- Public signatures stay: `getGainNode()`, `update()`, `changeGainTo()`, `onPlaySet()`,
  `onPlayRamp()`, `fadeIn()`, `fadeOut()`, the `ParamController` interface, the exported
  `Envelope` class and its public methods, `audioSourceNode`.
- Voice nodes are created on the instance's own `AudioContext` (multiple contexts are
  supported).
- `dispose()` leaves no connected node, including voices that are still ending.

## Approaches considered

**A. Targeted patch.** Keep the shared param. Remember the pending onset, re-issue the
onset anchor when volume or frequency changes before it, and preserve an in-flight ramp
up to the onset (`cancelAndHoldAtTime`, with a hand-kept record of the ramp for Firefox).
About a day, no API change. It is a fourth patch on the same seam, it needs a rule for
"queued shape wins over a later volume change", and it leaves `ez-audio-bab` blocked.

**B. A gain per voice.** Each play gets its own gain nodes; the instance gain holds only
volume. The reset disappears, so the defects cannot occur. Costs: a core restructure,
one change to what `onPlay*('gain')` values mean, and a rewrite of the mock-based gain
tests.

**Seth chose B on 2026-12-01**: "go with the right design, we're not on a deadline."

## The design

### Signal path

Today:

    source -> [osc filters] -> effectChainInput -> [effects] -> gainNode -> panner -> out

After:

    source -> shape -> fade -> [osc filters] -> effectChainInput -> [effects] -> gainNode -> panner -> out
              \____ per voice ____/                                              (volume only)

The two voice stages sit directly after the source, before any node the instance
shares between plays (oscillator filters, the effect chain).

### The voice

A voice is one play: a source node plus two gain nodes, created together at play time
and discarded when the source ends. It is internal and not exported.

| Stage | Who writes it | Contract |
|---|---|---|
| `shape` | The envelope; `onPlaySet` / `onPlayRamp('gain')` | Declared once when the play is scheduled, relative to its onset. The only later write is `Envelope.triggerRelease`. Value 1 means "at the user's volume". |
| `fade` | Every library fade: `fadeIn`, `fadeOut`, retrigger release, oscillator anti-click, `SampledNote` end-of-sample fade, `PolySynth` steal and panic, `crossfade` | Starts at 1 with no events. Written only through one fade helper, which records the active fade (start time, duration, from, to, curve). |

Two stages, not one, because the two kinds of write differ. Shape automation is
arbitrary (user ramps, exponential curves) and is never interrupted by the library.
Fades are interruptible, so they live on a param where the library always knows the
exact curve in flight.

**The fade helper.** One function owns all writes to `fade`. Every fade is built from
linear segments: one for a linear fade, many for an equal-power curve (enough that the
error against the true curve is under 0.5%). `setValueCurveAtTime` is not used, because
a curve in flight cannot be cut short exactly: cancelling removes the whole curve, and
a curve re-added with a start in the past is moved to the current time.

When a new fade arrives while one is in flight, the helper truncates the old one at the
new start time and continues from the value there. Where `cancelAndHoldAtTime` exists it
uses that, because it is atomic. Otherwise it computes the value at the truncation time
from the recorded segments, calls `cancelScheduledValues(t)`, and re-adds a ramp to that
value at `t`, which restores the same slope. Both paths must render the same samples.
When two fades to silence compete, the one that reaches silence first wins.

`BaseSound` holds every voice that has not ended: at most one current voice, plus any
that are still fading or releasing. `dispose()` disconnects all of them.
`audioSourceNode` remains the current voice's source.

### What happens on play

1. Create the voice on the instance's context. `shape` gets its onset value and the
   play's automation, all relative to onset. `fade` is left at 1 unless `fadeIn` is used.
2. Nothing touches `gainNode`.
3. Apply the retrigger rule to the previous voice (below).
4. Start the source at the onset.

Frequency follows the rule pan and detune already use
(`base-param-controller.ts:344`): the onset anchor is scheduled only when a ramp for
that param is queued. With no ramp queued, `update('frequency')` before onset simply
sets the pending node's value.

### Retrigger rule

One sounding voice per instance, as today. The rule is judged in audio time, at the new
voice's onset `T`, not at the moment `play` is called. For every other voice of the
instance:

- Its onset is at or after `T`: discard it now. It never sounds. (The later call wins.)
- It would still be audible after `T`: fade it to silence over `R`, **starting at `T`**,
  then stop its source. This applies whatever state it is in at `T`: sustaining, in a
  release, or with a stop scheduled for later than `T`. If it would reach silence by
  itself before `T + R`, leave it alone.
- It is silent before `T`: leave it alone.

`R` is 50 ms, or the new voice's envelope attack time if that is longer. The new voice
always starts its own shape from the beginning: an enveloped oscillator attacks from 0.

Today a retriggered enveloped oscillator picks its attack up from the previous level.
That was needed for continuity when both notes shared one gain; with separate voices it
would add the old level to the new one. Fading the old voice across the new attack
gives the same smooth handoff for slow attacks without doubling the level.

A note that is scheduled but has not started when the next one is scheduled is kept,
as long as its onset is earlier. This is what lets a mono line on one instance be
scheduled ahead (T11).

This rule lives in one place so that a later design can let `Sound` skip it.

### Stopping

`stop()`, `stopAt()` and `fadeOut()` act on every voice of the instance that has not
ended, not only the current one. A pending voice is discarded. `isPlaying` is true
while any voice has started and has not been stopped, so it stays true while an old
voice sounds ahead of a scheduled retrigger.

- `Sound` / `Track` `stop()` and `stopAt(T)`: unchanged, a hard stop of the source.
- `Oscillator.stopAt(T)`: a 10 ms fade **starting at `T`**, then stop the source, with
  or without an envelope. This keeps today's contract that `stopAt` bypasses the
  release (`oscillator.ts:582`); `PolySynth` steal and same-note retrigger
  (`poly-synth.ts:414`, `:582`) and the Transport demo rely on it. A note that is still
  pending takes the same path.
- `Oscillator.stop()` with an envelope: unchanged, the release starts now on `shape`
  and the source stops when it has finished.
- `fadeOut(d)`: fade to silence over `d` from now, then stop.
- `Envelope.triggerRelease`: always anchor the computed current value at the release
  start, on both the `cancelAndHoldAtTime` and fallback branches (`32u.13` item 1).

There is still no way to schedule a note-off that uses the envelope's release. That is
a gap in the API today and stays out of this change.

### Volume

`update('gain')`, `changeGainTo()` and the `volume` setter write `gainNode.gain` and
nothing else does. The envelope peak is 1; it is no longer scaled by the volume, so a
volume change during a held note takes effect at once. `_targetGain` remains as the
stored value behind the getter; the restore logic that reads it is deleted.

An LFO on gain keeps modulating `gainNode.gain`, as today.

### Other consumers

- `PolySynth`: voice stealing ranks voices by their voice level through an internal
  accessor, not by reading `getGainNode().gain.value`. Panic and steal silence a voice
  through the fade helper, not by writing the oscillator's gain directly
  (`poly-synth.ts:644-652`, `:713-717`).
- `SampledNote`: the end-of-sample fade is a fade ending at the sample end
  (`sampled-note.ts:53-55`).
- `crossfade`: its curves move from each track's `getGainNode().gain` to each track's
  current voice `fade`, as equal-power fades through the fade helper. What the listener
  hears is unchanged; the outgoing track's volume node is no longer left at zero
  (`utils/crossfade.ts:148-154`).
- `Sampler` / `BeatTrack` velocity: today each hit calls
  `changeGainTo(gain * velocity)` (`sampler.ts:247`), which writes the volume and, with
  lookahead, changes the level of the previous hit while it is still ringing. Velocity
  is per hit, so it becomes that play's shape level
  (`onPlaySet('gain').to(velocity)`), and the sampler's `gain` is set as the volume.
- `LFO` on frequency or detune: today it moves to the new source the moment one is
  created (`lfo.ts:273-279`). It stays connected to every voice until that voice ends,
  so a fading voice keeps its vibrato.

### What gets deleted

`resetGainForPlayback`; the temporary release-gain block in `Sound.setup`;
`Oscillator._routeThroughReleaseGain` and `_releaseTailEndsAt`; envelope peak scaling;
the retrigger branch of `Envelope.applyTo` (cancel and pickup); `PolySynth`'s
direct gain writes; `base-sound-gain-restore.test.ts`.

## Behaviour changes (for the changelog)

1. `onPlaySet('gain')` and `onPlayRamp('gain')` values are relative to the volume: 1
   means the instance's volume, not absolute 1.0. No difference at the default volume.
2. Volume changes always apply at once and persist: before a scheduled start, and
   during a held note with an envelope.
3. `getGainNode()` is the volume node. The library never automates it, and a ramp the
   user writes on it is not undone by the next play.
4. Oscillator effect tails ring out. The envelope and stop fade now act before the
   effect chain, so a reverb or delay tail continues after the note ends. Before, the
   tail was cut with the note. `Sound` already behaved this way.
5. `Oscillator.stopAt(future)` plays at full level until the stop time, then fades over
   10 ms. Before, it faded for the whole wait.
6. A same-instance retrigger scheduled ahead no longer leaves a gap before the note.
7. After `crossfade`, playing the outgoing track again is audible at its volume.
8. A retriggered enveloped oscillator attacks from 0 while the previous note fades
   across the attack. Before, the attack picked up from the previous level.
9. `Sampler` and `BeatTrack` velocity no longer changes the level of a hit that is
   still ringing.
10. `stop()` before a scheduled retrigger also stops the note that is still sounding,
    and `isPlaying` stays true until then.

## Invariants

- **I1** The volume a listener hears is always the last value the user set.
- **I2** Scheduling a future play never changes the level heard before its onset.
- **I3** A release or fade in flight keeps its slope until it ends or is replaced, and
  a replacement starts from the level at that instant.
- **I4** After any stop, fade or crossfade, the next play is audible at the user's
  volume.
- **I5** No source keeps running after its voice has reached silence and been stopped.
- **I6** The same input renders the same samples with and without
  `cancelAndHoldAtTime`.

## Test plan

The acceptance suite renders audio with `OfflineAudioContext` against the built
package, using the harness in `e2e/scheduled-notes.spec.ts`. A constant-valued buffer
or a fixed-frequency oscillator makes gain visible directly in the samples. Each test
is written first and recorded as failing or passing on today's `main`.

| # | Scenario | Expect |
|---|---|---|
| T1 | `Sound.playAt(t+0.5)`, then `changeGainTo(0.2)` | Level is 0.2 from onset |
| T2 | `Track.playIn(0.5)`, then `volume = 0.2` | 0.2 from onset; position, pause and seek still correct |
| T3 | `Oscillator.playAt(t+0.5)`, then `update('frequency')` to 660 | 660 Hz from the first sample |
| T4 | Enveloped oscillator, volume changed during sustain | Level follows at once, no step beyond the change itself |
| T5 | `changeGainTo(0.5)` + `onPlayRamp('gain').from(0).to(1).in(0.1)` | Ramp ends at 0.5 |
| T6 | Envelope release 0.3, `stop()` at 1.0, `playAt(1.2)` called at 1.1 | No step in 1.1 to 1.2; old release keeps its slope |
| T7 | T6, T9, T10, T15 with `cancelAndHoldAtTime` removed from the prototype | Same samples as with it (I6) |
| T8 | Oscillator, no envelope: `stopAt(now)` then `playAt(now+0.005)` | No step; new note at full volume |
| T9 | Oscillator: `fadeOut(1)`, then `stop()` at 0.4 | Continuous to silence; no jump at 0.4 |
| T10 | `Sound`: `fadeOut(1)`, then `fadeOut(0.1)` at 0.4 | Continuous; silent at 0.5 |
| T11 | Same-instance mono line, 8 notes scheduled 100 ms ahead, each before the previous has started | Every note sounds; no silent gap over 10 ms between notes |
| T12 | `playAt(5)` then `playAt(3)`, `loop = true` | The voice for 5 never sounds and its source is stopped |
| T13 | Oscillator with a delay effect, `stop()` | Echo energy after the note ends |
| T14 | `Oscillator.stopIn(1)` while playing, with and without envelope | Full level until 1.0, then silent by 1.01 |
| T15 | `crossfade(a, b, 2)` at 300 and 700 Hz, then `a.play()` | Midpoint RMS within 1% of today's equal-power value; `a` audible at its volume |
| T16 | `PolySynth` steal, same-note retrigger and panic | Silent within the fade time; no sample-to-sample step above the fade slope |
| T17 | `SampledNote` played to its end | End fade reaches zero at the sample end |
| T18 | Existing `scheduled-notes.spec.ts` cases | Still pass |
| T19 | Legato: `playAt(t)`, `stopAt(t+0.5)`, `playAt(t+0.3)` | First note is silent by `t+0.3+R`; it does not ring to `t+0.5` |
| T20 | Enveloped oscillator, attack 0.3, retriggered during sustain | Level never exceeds the envelope peak; no dip below half the sustain level |
| T21 | `playAt(now+1)` while a note sounds, then `stop()` at 0.5 | Silent from 0.5; nothing sounds at 1; `isPlaying` was true before the stop |
| T22 | `BeatTrack`: loud hit, then a ghost hit scheduled while it rings | Level of the loud hit's tail is unchanged by the ghost's velocity |
| T23 | Oscillator with a frequency LFO, retriggered with a long attack | Fading voice keeps its vibrato; no pitch step at the retrigger |

Unit tests on mocks cover structure only: voice nodes are created on the instance's
context; `dispose()` disconnects every voice, including ending ones; the ending-voice
set empties when sources end.

About 174 assertions across eight unit-test files currently assert automation calls on
`gainNode.gain`. Each is either retargeted to the voice param it now belongs to or
deleted where a rendered test above covers the behaviour.

One manual pass in Firefox and desktop WebKit runs T1, T6 and T9 through the same
harness page, since CI is Chromium only.

## Also touched

- 30 uses of `onPlaySet('gain')` / `onPlayRamp('gain')` across docs and demos:
  re-check each against behaviour change 1.
- `AmbientGenerator.vue` and `XYPad.vue` use `getGainNode()`: re-check against change 3.
- The signal-chain line in `CLAUDE.md`, `AGENTS.md` and `docs/guide/concepts.md`.
- `CHANGELOG.md`: the seven behaviour changes above.
- The full existing E2E suite must stay green, and the listening pass
  (`ez-audio-32u.4`) happens after this lands.

## Left to the builder

Names and file layout for the voice and the fade helper; how internal accessors are
kept out of the public types; how the controllers receive the voice each play; the
order of the port within the plan; margins after a fade before `source.stop()`.

## Left for a later design

`ez-audio-bab`: whether one `Sound` overlaps itself. With voices in place the mechanics
are simple (skip the retrigger rule), but the policy is not: what `stop()`, `isPlaying`
and `'end'` mean with several voices, whether there is a voice cap, and how `Track`
and `SampledNote` stay exclusive. Published 0.1.0 never overlapped (its `setup()`
disconnected the previous source), so this would be a new feature, not a restored one.

## Calls made in this design, for Seth to check

1. `ez-audio-bab` stays out of this change and gets its own design afterwards.
2. `stopAt` keeps bypassing the envelope release, as today. A scheduled musical
   note-off is a separate gap, not filled here.
3. A retriggered enveloped oscillator attacks from 0 while the old note fades across
   the attack. This is the one call best judged by ear, at the listening pass.
4. `crossfade` moves to the voices, so the outgoing track's volume is left alone.
5. Two gain nodes are always created per play; no lazy creation.
6. `Sampler` / `BeatTrack` velocity moves off the volume, as part of this change.
7. A stop reaches every voice that has not ended, and `isPlaying` covers them.
8. An LFO on pitch stays with each voice until it ends.

A reviewer read this design as the engineer who would build from it. Its questions on
the retrigger rule, `stopAt`, stop scope, velocity, fade truncation and the LFO are
answered above.
