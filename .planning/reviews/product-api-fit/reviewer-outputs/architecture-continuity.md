# Architecture/continuity reviewer output

- Lens: Architecture/continuity
- Project: TypeScript Web Audio library with React/Vue bindings
- Scope: Frozen 31-file architecture scope supplied by the orchestrator
- Tech stack: TypeScript/pnpm/Web Audio/React/Vue/VitePress
- Project context: Diagnosis-only audit of four-layer dependency direction and north-star continuity against product baseline `8c67cf119d32ba39e67b8b8d256345ac65ddeb34`; current audit commit `06a529efbbedde9cba717898e184e49597a778be` changes audit artifacts only.
- Relevant conventions: No product or public-documentation edits; intent activation belongs to the user action; resolved historical patterns count only when current evidence demonstrates regression.

## Known patterns watched for regression

All nine indexed patterns were marked resolved: `inconsistent-event-systems`, `missing-effect-dispose`, `fluent-api-conversion-gap`, `demo-resource-cleanup-inconsistency`, `demo-audio-init-duplication`, `stale-scheduled-work`, `ramp-setter-desync`, `ctor-setter-parity`, and `incomplete-disposal-cascade`. Current evidence below shows renewed instances of lifecycle-managed cleanup inconsistency and incomplete disposal cascading; the other seven did not show a regression in this scope.

## Architecture trace

| Semantic role | Current owner | Continuity assessment |
| --- | --- | --- |
| Session | Module globals in `packages/core/src/audio-context.ts` own the shared context, destination, volume, and mute | Incomplete: there is no coherent session/top-level disposal boundary, and master routing is captured at construction time. |
| Audio resource | `responseCache` owns fetched responses; each `Sound`/`Track` separately owns a decoded `AudioBuffer` | Fragmented: fetch cache, decode, buffering mode, and reusable resource identity are separate concerns with no public resource state. |
| Playback | `BaseSound`/`Sound` combine the reusable buffer, graph controls, latest source node, and one `_isPlaying` flag | Collapsed: one active occurrence has no distinct identity or control handle, and retriggering replaces the previous source. |
| Scope | `useCleanup()` is an opt-in registry; `LayeredSound` is a specialized owning composite | Missing on the canonical framework factory path: factory hooks/composables do not bind their instance to component/route teardown. |
| Graph capability | `BaseSound` exposes effect, analyzer, destination, and native-node attachment points | Mostly continuous: playback can gain effects/analyzers without replacement, but analyzer and external-effect ownership contracts are incomplete. |
| Musical clock | `Transport` owns the worker clock and registrations; `Sequence` retains its Transport | Optional and inward-facing, but parent/child disposal responsibility is split and leaves detached live-looking sequences. |

At the package dependency level, musical timing remains optional and application playback does not require `Transport` or `Sequence`. Effects and analysis attach through `BaseSound` without replacing the playback object, and their imports into `BaseSound` are type-only. The principal continuity failures are therefore semantic ownership failures at the session, resource/playback, scope, and disposal boundaries rather than a direct runtime dependency from an inner layer to musical timing.

Blocking sanity check: 2 findings were reclassified from yes to no. Finding 2 is a documented but product-inadequate ordering constraint rather than an implementation departure from its current stated behavior; Finding 7 is an ambiguous/missing ownership contract rather than a proven runtime fault. The four retained blockers each identify reachable incorrect production behavior. Meta-layer cap: 0 findings capped; every finding is in the product layer.

## Findings

### Finding 1

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/sound.ts:103
- lens: Architecture/continuity
- what: The canonical `Sound` object promises overlapping playback but each retrigger disconnects the prior source, fades it for 50 ms, stops it at 60 ms, and replaces the single `audioSourceNode` and `_isPlaying` state instead of preserving an independent playback occurrence.
- why: Rapid interface sounds cannot actually overlap for their natural duration and callers receive no per-occurrence handle for stop, fade, completion, or failure, collapsing the required resource and playback roles into one mutable object.
- fix: Introduce a distinct per-occurrence playback abstraction behind the canonical one-shot path while the reusable sound owns the decoded resource and graph defaults, and propagate the contract/API change across `packages/core/src/sound.ts:11`, `packages/core/src/sound.ts:103`, `packages/core/src/base-sound.ts:819`, `packages/core/src/base-sound.ts:895`, `packages/core/src/index.ts:403`, `docs/guide/concepts.md:22`, `docs/guide/getting-started.md:106`, and `docs/examples/basic-playback.md:91` in one task.

### Finding 2

- severity: high
- layer: product
- reachability: live
- blocking: no
- file: packages/core/src/audio-context.ts:110
- lens: Architecture/continuity
- what: `setGlobalVolume()` and `muteAll()` only affect objects created after the managed master gain is installed, while later `setMasterDestination()` calls can route future objects around that gain entirely.
- why: Application-wide volume and mute depend on setup order and manual per-object rerouting, so persisted global controls cannot reliably own all session audio and the default architecture exhibits first-created-object behavior.
- fix: Make the default session graph contain one stable master stage before any playable object exists and compose custom destinations with that stage instead of replacing it, propagating the routing contract across `packages/core/src/audio-context.ts:13`, `packages/core/src/audio-context.ts:71`, `packages/core/src/index.ts:197`, `packages/core/src/index.ts:245`, `packages/core/src/base-sound.ts:218`, `packages/core/src/base-sound.ts:518`, and `packages/core/src/layered-sound.ts:57` in one task.

### Finding 3

- severity: high
- layer: product
- reachability: live
- blocking: no
- file: packages/core/src/index.ts:1345
- lens: Architecture/continuity
- what: The public `Track` path advertised for music and long audio always fetches and decodes the full response into an `AudioBuffer`, and its inheritance chain only admits `AudioBufferSourceNode` or `OscillatorNode` sources.
- why: A true streamed background-media mode cannot be added behind the current resource/source model without widening or paralleling `BaseSound`/`Track`, so the Layer 1-to-Layer 2 progression already requires architectural replacement for a north-star use case.
- fix: Add explicit buffered and streamed resource strategies behind a shared playback-control and graph-output contract, propagating the decision across `packages/core/src/base-sound.ts:177`, `packages/core/src/track.ts:8`, `packages/core/src/index.ts:447`, `packages/core/src/index.ts:1345`, `docs/guide/getting-started.md:88`, `docs/guide/concepts.md:47`, and `docs/examples/basic-playback.md:91` while preserving the requirements at `.planning/specs/2026-08-15-product-api-fit-audit-design.md:62`.

### Finding 4

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/react/src/create-factory-hook.ts:27
- lens: Architecture/continuity
- what: The React and Vue factory wrappers described as single lifecycle-managed instances never stop or dispose their created instance on component unmount, and an instance resolving after unmount/reset is likewise left unowned.
- why: Route cleanup remains opt-in despite the canonical framework surface, so connected audio graphs and worker-backed Transports can survive navigation and regress the resolved cleanup-consistency pattern.
- fix: Give each factory hook/composable an automatic one-instance teardown that also disposes late async results and makes reset generation-safe, applying the change together at `packages/react/src/create-factory-hook.ts:24`, `packages/react/src/create-factory-hook.ts:27`, `packages/react/src/create-factory-hook.ts:43`, `packages/react/src/hooks.ts:37`, `packages/vue/src/create-factory-composable.ts:25`, `packages/vue/src/create-factory-composable.ts:27`, `packages/vue/src/composables.ts:39`, `packages/react/src/use-cleanup.ts:8`, and `packages/vue/src/use-cleanup.ts:8`.

### Finding 5

- severity: medium
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/base-sound.ts:567
- lens: Architecture/continuity
- what: `setAnalyzer()` replaces `_analyzer` before rewiring, so the old analyzer input is never disconnected, and `BaseSound.dispose()` merely nulls the analyzer while `Analyzer` exposes no disposal method.
- why: Detaching, replacing, or disposing analysis leaves the previous analyzer connected to its destination and able to route later input unexpectedly, demonstrating a current regression of the resolved incomplete-disposal-cascade pattern.
- fix: Disconnect the prior analyzer before replacement and define an explicit borrowed-versus-owned Analyzer lifecycle with idempotent disposal, propagating it across `packages/core/src/base-sound.ts:337`, `packages/core/src/base-sound.ts:544`, `packages/core/src/base-sound.ts:1270`, `packages/core/src/analyzer.ts:61`, `packages/core/src/index.ts:869`, `docs/examples/effects.md:336`, `docs/examples/visualization.md:49`, `packages/react/src/hooks.ts:111`, and `packages/vue/src/composables.ts:104`.

### Finding 6

- severity: medium
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/src/effects/effect-wrapper.ts:97
- lens: Architecture/continuity
- what: The public `ExternalEffect` contract accepts any object with only `connect()`, but that shape has no input node and the wrapper silently swallows the failed input connection while still wiring its output.
- why: A compile-valid graph escape hatch can produce an unwired wet path with no actionable error, so native/third-party interoperation is falsely generalized beyond the shapes the graph can actually compose.
- fix: Require either an `AudioNode` or an explicit input/output adapter shape and throw on unsupported objects, propagating the contract across `packages/core/src/effects/effect-wrapper.ts:5`, `packages/core/src/effects/effect-wrapper.ts:62`, `packages/core/src/effects/effect-wrapper.ts:218`, `packages/core/src/effects/index.ts:52`, `packages/core/src/index.ts:6`, `packages/core/src/index.ts:1511`, and `docs/examples/effects.md:268` in one task.

### Finding 7

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: packages/core/src/transport.ts:487
- lens: Architecture/continuity
- what: `Transport.dispose()` merely unregisters its non-reparentable Sequences instead of disposing them, leaving each Sequence's callbacks, listeners, Transport reference, and public mutation methods alive after its only clock is gone.
- why: Musical-clock ownership is split between parent and child, so a retained Sequence appears usable but can never schedule again and its resources are not released by the documented top-level cleanup.
- fix: Choose and enforce one ownership rule—prefer Transport disposal cascading through `Sequence.dispose()`—and cover all disposed-state consumers (`at`, `remove`, and `clear`) while propagating the contract across `packages/core/src/transport.ts:483`, `packages/core/src/transport.ts:496`, `packages/core/src/transport.ts:562`, `packages/core/src/sequence.ts:70`, `packages/core/src/sequence.ts:153`, `packages/core/src/sequence.ts:185`, `packages/core/src/sequence.ts:196`, `packages/core/src/sequence.ts:423`, `packages/core/src/index.ts:990`, `docs/guide/transport.md:119`, and `docs/examples/transport-sequencer.md:54`.

### Finding 8

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: packages/core/src/preload.ts:14
- lens: Architecture/continuity
- what: `preload()` and ordinary URL loading cache a cloneable `Response`, but every cache hit still converts the body and calls `decodeAudioData()` to create a new buffer and sound object.
- why: The foundation has no reusable decoded-resource identity or ready state, so `isPreloaded()` means network-fetched rather than ready-to-play and repeated scope/object creation pays repeated decode cost.
- fix: Add a bounded decoded-resource cache with explicit loading/ready/failed state and context strategy, propagating semantics across `packages/core/src/preload.ts:10`, `packages/core/src/preload.ts:54`, `packages/core/src/preload.ts:125`, `packages/core/src/index.ts:360`, `packages/core/src/index.ts:391`, `packages/core/src/index.ts:1334`, `docs/guide/getting-started.md:280`, and `docs/examples/basic-playback.md:178` in one task.

## Documentation opportunity tally

7 candidates.

### Candidate: Resource versus playback occurrence
- Source: review finding 1
- Audience: both
- Product layer: application playback
- Observed friction: `Sound` is described as reusable and overlapping, but the current API does not expose or control each active occurrence separately.
- Suggested form: concept
- Suggested content: Teach the lifecycle and ownership distinction between reusable audio media, graph defaults, and one active playback, including overlapping stop/fade/completion examples.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Global bus ownership and routing
- Source: review finding 2
- Audience: both
- Product layer: foundation
- Observed friction: Global volume and mute currently depend on whether the master bus was installed before playable objects were constructed.
- Suggested form: migration
- Suggested content: Explain the post-decision session/master routing model, how persisted volume and mute apply, and how a custom native destination composes without bypassing global controls.
- Canonical public API: `setGlobalVolume`, `muteAll`, `setMasterDestination`, `setDestination`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Buffered clips versus streamed media
- Source: review finding 3
- Audience: both
- Product layer: foundation
- Observed friction: `Track` is recommended for long audio even though the current URL path fully fetches and decodes it.
- Suggested form: concept
- Suggested content: Give a decision table for buffered and streamed resources, supported controls, graph capabilities, memory tradeoffs, and when each mode is canonical.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Framework scope ownership
- Source: review finding 4
- Audience: both
- Product layer: application playback
- Observed friction: Factory hooks/composables look lifecycle-owned while cleanup currently requires a separate opt-in registry and does not cover late async completion.
- Suggested form: recipe
- Suggested content: Show canonical React and Vue component/route creation, intent-bound loading, automatic teardown, pending-load cancellation, and the raw-factory escape hatch for many ephemeral voices.
- Canonical public API: `useSound`, `useTrack`, `useTransport`, `useCleanup`, `reset`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Analyzer attachment ownership
- Source: review finding 5
- Audience: both
- Product layer: expressive audio
- Observed friction: Analyzer examples attach a graph node and start an animation loop without teaching detach, animation cancellation, or disposal ownership.
- Suggested form: recipe
- Suggested content: Add a complete attach/use/detach/dispose example that cancels `requestAnimationFrame` and states whether the sound or caller owns the Analyzer.
- Canonical public API: `createAnalyzer`, `setAnalyzer`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Safe external-effect adapters
- Source: review finding 6
- Audience: both
- Product layer: expressive audio
- Observed friction: The docs imply any connect-only object can be wrapped even though a composable effect also needs an addressable input.
- Suggested form: API reference
- Suggested content: Specify the exact accepted native-node and third-party adapter shapes, context-compatibility requirement, failure behavior, and one valid custom adapter example.
- Canonical public API: `ExternalEffect`, `wrapEffect`, `createEffect`
- Confidence: demonstrated
- Priority signal: supporting

### Candidate: Transport and Sequence disposal
- Source: review finding 7
- Audience: both
- Product layer: musical systems
- Observed friction: Transport cleanup says the clock is released but does not define whether registered Sequences are destroyed, detached, or reusable.
- Suggested form: API reference
- Suggested content: State the ownership cascade for Transport, BeatTrack, and Sequence, list post-disposal behavior, and show route-level cleanup for a sequencer.
- Canonical public API: `createTransport`, `createSequence`, `Transport.dispose`, `Sequence.dispose`
- Confidence: demonstrated
- Priority signal: blocking

Coverage: examined 31 files, skipped 0 files (none).
