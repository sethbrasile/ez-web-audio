# Lifecycle / activation reviewer output

## Review configuration

- **Lens:** Lifecycle/activation
- **Project:** TypeScript Web Audio library with React/Vue bindings
- **Scope:** `packages/core/src/audio-context.ts`, `packages/core/src/base-sound.ts`, `packages/core/src/index.ts`, React/Vue `use-audio-context.ts`, `use-cleanup.ts`, `create-factory-hook.ts`, `create-factory-composable.ts`, and `docs/guide/getting-started.md`, `concepts.md`, `multiple-contexts.md`
- **Tech stack:** TypeScript, pnpm, Web Audio, React, Vue
- **Context:** Diagnosis-only product/API-fit audit. No product or documentation changes were made.
- **Conventions:** Activation must occur on the intent-bearing action; resolved historical patterns count only with current evidence; no generic forced-init UI is assumed.
- **Known patterns:** All nine resolved index patterns were treated as regression-watch context. No finding below is attributed to a historical pattern without current evidence.

## Lifecycle trace

| Transition | Current owner and evidence | Review result |
| --- | --- | --- |
| Create / prepare | Context-free factory paths call `initAudio()` before decoding or construction; explicit-context overloads bypass it (`packages/core/src/index.ts:364-381`, `packages/core/src/index.ts:435-445`). | Resource preparation and activation are coupled for context-free construction; `preload()` is the separate cache path described in the guide. |
| Activate | `initAudio()` calls `unlockAudioContext()` (`packages/core/src/index.ts:118-141`); `BaseSound.playAt()` retries `resume()` if suspended (`packages/core/src/base-sound.ts:895-918`). | Core has an activation path, but framework wrappers defer it across dynamic import (LA-01). |
| Interrupt / retry | `initAudio()` emits `AudioContextError` for `interrupted` (`packages/core/src/index.ts:121-127`). | Existing `BaseSound` instances do not expose that same structured interruption branch; this review found no safe basis in scope to classify that difference as a runtime defect. |
| Close / recover | Shared-context recreation occurs at `packages/core/src/audio-context.ts:58-68`; live sounds retain their original context. | Recreating a context with an installed destination/global gain leaves cross-context routing state behind (LA-03). |
| Global controls | Global gain/mute are lazy master-destination state (`packages/core/src/audio-context.ts:73-154`); each `BaseSound` captures its destination at construction (`packages/core/src/base-sound.ts:218-232`). | Current and future sounds have different ownership semantics (LA-05). |
| Framework lifecycle | React uses refs/effects; Vue registers unmount cleanup (`packages/react/src/use-cleanup.ts:8-45`, `packages/vue/src/use-cleanup.ts:8-38`). | No SSR-time browser-global access is present in the frozen bindings. Pending factory reset is still stale-result prone in both bindings (LA-04). |

## Findings

### LA-01 — Framework context hooks can lose the user-gesture activation boundary

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/react/src/use-audio-context.ts:20`, `packages/vue/src/use-audio-context.ts:13`
- lens: Lifecycle/activation
- what: Both public `useAudioContext().init()` implementations wait for `import('ez-web-audio')` before calling `initAudio()`, so a click/tap can cross an asynchronous module-resolution boundary before the only code that calls `AudioContext.resume()`.
- why: A cold or code-split binding can therefore invoke activation outside the transient browser gesture even when the application calls `init()` directly in the intent handler, causing the first interaction to remain suspended or require a later incidental body gesture.
- fix: Keep the activation-capable core entry synchronously available to these bindings, or expose an explicitly synchronous gesture-safe activation handoff; propagate the change to both `packages/react/src/use-audio-context.ts:20-24` and `packages/vue/src/use-audio-context.ts:13-16`, and add gesture-boundary coverage for cold dynamic-module resolution.

### LA-02 — Routing APIs accept foreign-context nodes and fail later at connection time

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/core/src/audio-context.ts:44`, `packages/core/src/base-sound.ts:530`
- lens: Lifecycle/activation
- what: `setMasterDestination()` and `BaseSound.setDestination()` store any `AudioNode` without verifying that it belongs to the receiving sound/shared context.
- why: The downstream consumer contract is a same-context `AudioNode.connect()` call (`packages/core/src/base-sound.ts:374-385`); passing a node from another context is a normal public-API input that produces a late platform exception while wiring or constructing a sound instead of an immediate actionable library error.
- fix: Validate `node.context` against the shared context in `setMasterDestination()` and against `this.audioContext` in `setDestination()`, throwing the library's typed validation/context error before mutating routing; propagation check covers `packages/core/src/audio-context.ts:44-45`, `packages/core/src/index.ts:207-232`, and `packages/core/src/base-sound.ts:530-533`.

### LA-03 — Closed-context recreation preserves an incompatible master destination/global gain

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/core/src/audio-context.ts:58`
- lens: Lifecycle/activation
- what: When a closed shared context is replaced, `getOrCreateAudioContext()` only assigns `_audioContext`; it retains `_masterDestination` and `_globalGainNode`, whose nodes belong to the old context.
- why: Any app that used the public global volume/mute API or installed a master node, then closes the shared context and creates another sound, makes `BaseSound` select the stale destination (`packages/core/src/base-sound.ts:229`) and attempt a cross-context connection, which is incorrect production behavior rather than recoverable lifecycle state.
- fix: Make context replacement an atomic routing-state transition: clear custom master ownership and invalidate the old managed gain, then rebuild the managed gain from persisted mute/volume state in the new context (or fail with a typed requirement to reinstall custom routing); update every `_masterDestination`/`_globalGainNode` lifecycle site in `packages/core/src/audio-context.ts:13-20, 44-45, 58-68, 73-103, 209-215` and verify a close → recreate → global-volume/mute regression path.

### LA-04 — `reset()` cannot prevent an in-flight factory result from resurrecting after reset

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/react/src/create-factory-hook.ts:43`, `packages/vue/src/create-factory-composable.ts:34`
- lens: Lifecycle/activation
- what: Each factory wrapper clears its pending reference in `reset()`, but the already-started promise still assigns its result into `created.current`/`instance.value` when it settles.
- why: Reset during a slow resource factory (for example route cleanup or replacing a sound) can repopulate state with an object that reset did not dispose, leaving the UI and lifecycle owner with a stale live instance.
- fix: Associate each load with a generation/token and only commit a result when it is still current; dispose a stale resolved result exactly once, and apply the same protocol to `packages/react/src/create-factory-hook.ts:43-60, 64-92` and `packages/vue/src/create-factory-composable.ts:34-46, 50-75`.

### LA-05 — “Global” mute/volume ownership starts too late to control already-created sounds

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: `packages/core/src/audio-context.ts:81`
- lens: Lifecycle/activation
- what: `setGlobalVolume()`/`muteAll()` install a master gain only when first called, while each `BaseSound` snapshots its destination during construction, so the APIs affect future instances but not sounds already prepared or playing.
- why: This is a deliberately documented limitation, not a hidden code bug, but it leaves a common session-level control unavailable at the moment a user expects mute/volume to act on the current mix and forces every consumer to discover and re-route prior instances manually.
- fix: Treat this as a missing product capability: introduce an explicit session/mix owner that owns routing before resources are created and can govern current and future playbacks, or retain the documented future-only contract but name it as such rather than presenting it as app-global control; propagation check includes `packages/core/src/audio-context.ts:81-154`, `packages/core/src/base-sound.ts:218-232`, and `packages/core/src/index.ts:245-296`.

### LA-06 — The lifecycle state table overstates automatic suspended recovery and denies singleton recreation

- severity: low
- layer: product
- reachability: live
- blocking: no
- file: `docs/guide/concepts.md:108`
- lens: Lifecycle/activation
- what: The guide says suspended state is handled automatically via `play()` and a closed context “cannot recover,” although `playAt()` only attempts `resume()` and warns that an interaction is still required (`packages/core/src/base-sound.ts:907-917`), while the shared-context helper creates a replacement context after close (`packages/core/src/audio-context.ts:58-68`).
- why: The table conflates existing-instance limits with singleton behavior and can lead users to put the recovery call on a non-gesture path or assume that no new library resource can be created after closing the singleton.
- fix: Document separate behavior for an existing instance, a suspended shared context, an interrupted context, and a closed shared context; state that an explicit-context caller owns its own `resume()` and recovery path, consistent with `docs/guide/multiple-contexts.md:32-38`.

## Documentation opportunity tally

**Count: 3 candidates.**

- candidate_id: `DOC-LA-01`
  finding: `LA-01`
  type: gotcha/example
  target: React and Vue binding guides
  evidence: `packages/react/src/use-audio-context.ts:20-24`; `packages/vue/src/use-audio-context.ts:13-16`
  candidate: Show a first-gesture pattern that activates synchronously and explain why a lazily loaded framework binding must preserve that boundary.

- candidate_id: `DOC-LA-02`
  finding: `LA-05`
  type: public-type/ownership explanation
  target: global volume/mute guide section
  evidence: `packages/core/src/audio-context.ts:81-154`; `packages/core/src/base-sound.ts:218-232`
  candidate: Explain future-only master routing versus an eventual session/mix owner, including a current-sound counterexample.

- candidate_id: `DOC-LA-03`
  finding: `LA-06`
  type: recovery message
  target: `docs/guide/concepts.md`
  evidence: `docs/guide/concepts.md:95-110`; `packages/core/src/index.ts:118-141`; `packages/core/src/audio-context.ts:58-68`
  candidate: Replace the four-row state table with actionable suspended, interrupted, closed-singleton, and explicit-context recovery instructions.

## Limits and non-findings

- No tests are in the frozen lifecycle scope, so this report does not claim test-suite coverage of suspended, interrupted, closed, retry, gesture-boundary, SSR, or Strict Mode scenarios; the requested tests are recommendations attached to the live product findings.
- No browser-engine-specific diagnosis was made beyond the Web Audio contract embodied by the project code; Safari/iOS interruption edge behavior may need device verification during remediation.
- The React/Vue cleanup hooks avoid browser-global access during render and attach cleanup in lifecycle APIs, so this bounded review found no separate SSR/Strict Mode defect there.

Coverage: examined 12 files, skipped 0 files (the complete frozen scope was reviewed; only lifecycle-relevant public line context was read in the two large core files).
