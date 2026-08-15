# Resources/playback reviewer output

**Lens:** Resources/playback
**Project type:** TypeScript Web Audio library with React and Vue bindings
**Product baseline:** `8c67cf119d32ba39e67b8b8d256345ac65ddeb34`
**Current audit commit:** `06a529efbbedde9cba717898e184e49597a778be`
**Scope:** `packages/core/src/base-sound.ts`, `sound.ts`, `track.ts`, `preload.ts`, `sprite.ts`, `layered-sound.ts`, `utils/collections.ts`, `docs/guide/getting-started.md`, `docs/examples/basic-playback.md`, `audio-sprite.md`, `layered-sound.md`.

## Findings

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/sound.ts:103; packages/core/src/base-sound.ts:904; docs/guide/getting-started.md:111; docs/examples/basic-playback.md:98
- lens: Resources/playback
- what: `Sound` is documented as allowing concurrent overlapping calls, but each retrigger disconnects the previous source, clears its completion handler, and schedules it to stop after only a 60 ms release tail while the instance retains only the newest source.
- why: Rapid-fire effects therefore do not produce independently controllable playback identities or per-play completion events, and `stop()`, gain/pan, fades, and `isPlaying` apply only to the newest source despite the public overlap promise.
- fix: Introduce an explicit per-playback voice/handle owning its source, controls, lifecycle events, and disposal; apply the change consistently to `packages/core/src/sound.ts:11`, `docs/guide/getting-started.md:111`, and `docs/examples/basic-playback.md:98,108-115`, or explicitly redefine `Sound` as retrigger-with-release rather than overlap.

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/base-sound.ts:953; packages/core/src/base-sound.ts:1072
- lens: Resources/playback
- what: A future `stopAt()` schedules `node.stop(time)` before its JavaScript cleanup callback marks playback stopped, so the source's shared `onended` handler can classify the programmatic stop as a natural `end`.
- why: Consumers using lifecycle events to synchronize UI, scopes, or chained playback can receive `end` instead of the documented programmatic `stop`, with the result dependent on task timing rather than the requested control operation.
- fix: Record the scheduled-stop intent against the exact source before calling `node.stop(time)` and have its `onended` path emit/suppress the correct lifecycle event; cover `stopIn()`, `stopAt(future)`, and `playInAndStopAfter()` together at `packages/core/src/base-sound.ts:849,868,1016,1037`.

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/sprite.ts:161; packages/core/src/sprite.ts:333; docs/examples/audio-sprite.md:115
- lens: Resources/playback
- what: `AudioSprite` records only looping sources, so `dispose()` and `stopAll()` leave currently playing non-looping segments connected and audible even though the disposal contract says it stops all active sources.
- why: Route teardown or component cleanup can leave one-shot audio playing after its owner has been disposed, while callers cannot stop or observe that active playback through the advertised resource lifecycle.
- fix: Track every created sprite source until `onended`, stop and disconnect all of them during `stopAll()`/`dispose()`, and update the looping-specific API description and `docs/examples/audio-sprite.md:115-116` to distinguish all-active cleanup from name-based loop controls.

- severity: medium
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/base-sound.ts:1225
- lens: Resources/playback
- what: `fadeOut()` returns a promise settled only by its tracked timeout, but `playAt()`, `stopAt()`, and `dispose()` cancel that timeout without resolving or rejecting the returned promise.
- why: A caller awaiting a fade during an interruption, retrigger, explicit stop, or teardown can wait forever even though the sound's state changed, breaking cleanup and playback sequencing.
- fix: Model each pending fade as a cancellable operation whose promise always settles with a documented completed/cancelled outcome, and apply the same settlement path at `packages/core/src/base-sound.ts:904,1047,1075,1294`.

- severity: medium
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/layered-sound.ts:191
- lens: Resources/playback
- what: `LayeredSound.playFor()` creates an untracked timeout that survives `stop()`, a subsequent play, and `dispose()`; after disposal it calls the throwing async `stop()` callback without handling its rejection.
- why: A timed layered playback can later stop a newer playback or surface an unhandled rejection after teardown, contrary to a resource owner whose scheduled work is disposed with the resource.
- fix: Store and clear the `playFor()` timeout on stop, replay, and dispose, settle/cancel its operation explicitly, and handle the callback promise; this is a possible regression of the resolved `stale-scheduled-work` pattern.

## Documentation opportunity tally

| Candidate | Source | Audience | Product layer | Observed friction | Suggested form/content | Canonical public API | Confidence | Priority signal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Playback identity and overlap contract | `packages/core/src/sound.ts:11-13`, `docs/guide/getting-started.md:106-114`, `docs/examples/basic-playback.md:91-115` | Game/UI developers triggering the same effect rapidly | Resource-to-playback boundary | The docs say a `Sound` overlaps while its controls and events are instance-wide, leaving users no way to predict which play a control or event represents. | Add a concise resource-versus-playback explanation and an example that shows either returned per-voice handles or the documented retrigger semantics after the API decision. | `createSound`, `Sound.play`, `Sound.stop`, `Sound.on` | High | Directly accompanies high finding RPB-1 |
| Preload cache boundary | `packages/core/src/preload.ts:10-23,64-105`, `docs/guide/getting-started.md:280-295`, `docs/examples/basic-playback.md:178-199` | App developers optimizing first interaction | Fetch/cache/decode pipeline | `preload()` stores cloned `Response` objects and `isPreloaded()` reports that cache, while the guides call the later factory result “instant” or “ready to play immediately.” | State that preload warms the URL response cache, not a decoded reusable `AudioBuffer`; explain that factory creation/decoding still precedes playback and direct callers to cache-limit and eviction controls. | `preload`, `isPreloaded`, `clearPreloadCache`, `setPreloadCacheLimit` | High | Prevents false latency and memory expectations; no streaming capability is promised or required in this frozen scope |
| Sprite active-playback control boundary | `packages/core/src/sprite.ts:281-408`, `docs/examples/audio-sprite.md:97-117` | Developers using sprites for effects and ambience | Sprite resource/playback boundary | One-shot segments have no public per-play identity, while named `stop()` targets only looping instances and the example labels `stopAll()` as all active playback. | Document one-shot fire-and-forget behavior and loop-group stopping separately; after RPB-3 is fixed, show disposal as the all-active cleanup path. | `AudioSprite.play`, `AudioSprite.stop`, `AudioSprite.stopAll`, `AudioSprite.dispose` | High | Directly accompanies high finding RPB-3 |
| Layered ownership and timed teardown | `packages/core/src/layered-sound.ts:22-31,191-210,267-313`, `docs/examples/layered-sound.md:109-116,158-175` | Developers composing persistent synchronized groups | Composite resource lifecycle | The docs present `LayeredSound` as persistent and manageable but do not state that disposal cascades into owned layers or what interrupts a timed play. | Add a lifecycle note: layers are owned and disposed by the composite; `playFor()` is an interruptible operation whose cancellation behavior is explicit once RPB-5 is fixed. | `createLayeredSound`, `LayeredSound.playFor`, `LayeredSound.stop`, `LayeredSound.dispose` | Medium | Supports the possible stale-scheduled-work regression fix |

## Capability boundaries assessed without finding

- The frozen scope is buffer-backed: `Sound` accepts an `AudioBuffer` (`packages/core/src/sound.ts:87`) and `AudioSprite` holds one (`packages/core/src/sprite.ts:167-178`). It exposes no streaming-media resource in this scope. That absence is not a defect because no scoped public contract promises streaming.
- `Track` intentionally represents one controllable playback at a time (`packages/core/src/track.ts:38,284-303`); pause, resume, seek, and position are resource-level controls rather than a missing multi-voice feature.
- AudioSprite has no per-one-shot pause, seek, event, or voice-handle API. This is recorded as a documentation boundary rather than a missing feature; the defect is the inaccurate all-active disposal claim in RPB-3.
- Bounded preload eviction is implemented as FIFO entry count, not a byte budget (`packages/core/src/preload.ts:4-14,36-52`). This is a tradeoff worth documenting, not a defect within the stated capability.

Counts: critical 0, high 3, medium 2, low 0; blocking 5, non-blocking 0; documentation opportunities 4.

Coverage: examined 11 files, skipped 0 files (none).
