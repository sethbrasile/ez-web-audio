# Framework ownership review

Product baseline: `8c67cf119d32ba39e67b8b8d256345ac65ddeb34`  
Current audit commit: `06a529efbbedde9cba717898e184e49597a778be`  
Frozen-tree check: the baseline-to-current diff contains audit artifacts only; no scoped product file changed.

You are a Framework ownership reviewer for a TypeScript Web Audio library with React and Vue bindings project.

SCOPE: `packages/react/README.md`, `packages/react/src/index.ts`, `packages/react/src/hooks.ts`, `packages/react/src/create-factory-hook.ts`, `packages/react/src/use-audio-context.ts`, `packages/react/src/use-cleanup.ts`; `packages/vue/README.md`, `packages/vue/src/index.ts`, `packages/vue/src/composables.ts`, `packages/vue/src/create-factory-composable.ts`, `packages/vue/src/use-audio-context.ts`, `packages/vue/src/use-cleanup.ts`, `packages/vue/src/use-ensure-loaded.ts`; `docs/examples/react-integration.md`, `docs/examples/drum-machine-vue.md`

TECH STACK: TypeScript, pnpm, Web Audio API, React/Vue

PROJECT CONTEXT: Diagnosis-only audit of React/Vue parity and lifetime/gesture ownership for the north-star journey; external research withheld.

RELEVANT PROJECT CONVENTIONS:

- No product/docs edits. An intent-bearing handler, not an effect/watcher or generic init screen, must own activation.
- Historical patterns are resolved unless current evidence proves regression.

KNOWN PATTERNS (from previous reviews):

`inconsistent-event-systems; missing-effect-dispose; fluent-api-conversion-gap; demo-resource-cleanup-inconsistency; demo-audio-init-duplication; stale-scheduled-work; ramp-setter-desync; ctor-setter-parity; incomplete-disposal-cascade — resolved regression watch.`

REVIEW CRITERIA:

- Compare React/Vue semantic parity and public naming.
- Trace sync gesture path, async loading, suspension/error state.
- Test component/route cleanup, manual listeners/timers, factory reset and stale references.
- Assess SSR/client boundary and React StrictMode/Vue cached lifecycle.
- Separate core escape hatch from adapter canonical path.
- Report concrete product behavior not stylistic docs polish.

## Findings

### F-01 — async module loading breaks the adapter’s activation guarantee

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/react/src/use-audio-context.ts:20`; `packages/vue/src/use-audio-context.ts:13`; `docs/examples/drum-machine-vue.md:164`
- lens: Framework ownership
- what: Both `useAudioContext().init()` implementations await a dynamic import before invoking `initAudio()`, and the Vue drum-machine’s click path repeats that deferred import before its first factory call.
- why: On a cold module/chunk load, execution can resume after the transient user-activation task; an “Enable audio” or Play interaction can therefore reach Web Audio too late for browser audio unlock, contradicting the bindings’ intent-bound activation contract.
- fix: Make the activation call synchronously reachable from the interaction handler through the already SSR-safe core import boundary (the other factory bindings already statically import core factories), and correct the React guide’s recommendation at `docs/examples/react-integration.md:80-96,239`; propagate the change across `packages/react/src/use-audio-context.ts:20-24`, `packages/vue/src/use-audio-context.ts:13-17`, and `docs/examples/drum-machine-vue.md:164-188`.

### F-02 — `reset()` permits an obsolete load to overwrite a newer lifecycle

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/react/src/create-factory-hook.ts:34-61,64-92`; `packages/vue/src/create-factory-composable.ts:27-47,50-75`
- lens: Framework ownership
- what: `reset()` clears `pending` but does not invalidate the already-running promise, so a pre-reset factory completion can later assign `created`/`instance` after reset or after a replacement load has begun.
- why: A user retrying, changing a route/input, or resetting while an asset is loading can receive the wrong instance; its resource is not disposed by the reset that was meant to discard it, and each implementation’s unconditional `finally` can also clear a newer pending marker.
- fix: Attach a per-load generation/identity token, commit state only when it still owns the active generation, and stop/dispose stale completions; apply the same protocol to every named occurrence in `packages/react/src/create-factory-hook.ts:34-61,64-92` and `packages/vue/src/create-factory-composable.ts:27-47,50-75`.

### F-03 — canonical async registration leaks resources after component teardown

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/react/src/use-cleanup.ts:11-14,40-44`; `packages/vue/src/use-cleanup.ts:11-14,34-35`
- lens: Framework ownership
- what: `useCleanup().register()` continues adding to a cleared disposable set after unmount, while the documented canonical handlers call `register(await load(...))` and may resume after that teardown.
- why: Navigating away during a slow first load leaves the completed node/worker/timer registered too late for the one cleanup callback; it can then play or retain resources without a mounted owner in either framework.
- fix: Give cleanup scopes a closed state so late registration immediately stops/disposes the object (and combine with F-02’s load invalidation); propagate this behavior to `packages/react/src/use-cleanup.ts:11-14,40-44` and `packages/vue/src/use-cleanup.ts:11-14,34-35`, covering the canonical occurrences at `packages/react/README.md:23`, `packages/vue/README.md:23`, `packages/vue/src/use-ensure-loaded.ts:45`, and `docs/examples/react-integration.md:65,115,142,186`.

### F-04 — Vue cached routes retain component-scoped audio indefinitely

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `packages/vue/src/use-cleanup.ts:1,34-35`
- lens: Framework ownership
- what: Vue cleanup subscribes only to `onUnmounted`; a component retained by `<KeepAlive>` is deactivated rather than unmounted, so its registered audio continues after the user leaves that route.
- why: The normal adapter path promises component lifetime cleanup, but a common Vue route-caching lifecycle leaves playback and resource ownership attached to a screen that is no longer active.
- fix: Dispose component-scoped registrations on deactivation as well as unmount (idempotently), and document that intentionally app-global audio must use an explicit owner rather than a route component; the sole lifecycle subscription in scope is `packages/vue/src/use-cleanup.ts:1,34-35`.

### F-05 — the Vue “full component” bypasses the safe adapter path and leaves timers/tracks alive

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: `docs/examples/drum-machine-vue.md:156-208`
- lens: Framework ownership
- what: The advertised complete Vue example dynamically creates raw `BeatTrack` objects, schedules a restart with `setTimeout`, and provides neither track disposal nor timeout cancellation when the component/route ends.
- why: Copying the example produces stale scheduled playback after route teardown and bypasses the Vue bindings’ stated canonical cleanup ownership; this is current evidence of the resolved `demo-resource-cleanup-inconsistency` and `stale-scheduled-work` patterns regressing in documentation.
- fix: Rework the example to use the Vue factory composable plus `useCleanup`, retain and cancel the pending restart timer in the lifecycle teardown, and ensure late initialization cannot begin playback after disposal; update all related occurrences in `docs/examples/drum-machine-vue.md:164-206` as one task.

### F-06 — Vue’s package README hides six shipped factory composables

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: `packages/vue/README.md:43-57`; `packages/vue/src/index.ts:1-25`
- lens: Framework ownership
- what: The Vue README claims every core factory has a composable but its public table omits shipped `useAnalyzer`, `useFont`, `useLayeredSound`, `useSequence`, `useSprite`, and `useWhiteNoise`, which the entry point exports.
- why: React and Vue appear to have different supported surfaces to a user choosing a framework, directing Vue users toward raw factories even where a lifecycle-aware composable exists.
- fix: Generate or maintain the Vue public API table from the entry-point exports and include all six omitted names; the propagation scope is `packages/vue/README.md:43-57` against `packages/vue/src/index.ts:1-25`.

## Documentation opportunity tally

Frozen candidate fields: `candidate_id | kind | linked_finding | code_evidence | proposed_target | status`.

| candidate_id | kind | linked_finding | code_evidence | proposed_target | status |
| --- | --- | --- | --- | --- | --- |
| DOC-FW-01 | activation recovery message | F-01 | `packages/react/src/use-audio-context.ts:20-24`; `packages/vue/src/use-audio-context.ts:13-17` | Both adapter guides: explain that the first sound-producing control owns activation and how a failed unlock can be retried | proposed |
| DOC-FW-02 | async-route teardown gotcha | F-03 | `packages/react/src/use-cleanup.ts:11-14,40-44`; `packages/vue/src/use-cleanup.ts:11-14,34-35` | Framework cleanup API docs: define late-load disposal and the expected caller result | proposed |
| DOC-FW-03 | cached-lifecycle counterexample | F-04 | `packages/vue/src/use-cleanup.ts:1,34-35` | Vue guide: distinguish route-scoped audio from intentionally app-global audio under `<KeepAlive>` | proposed |
| DOC-FW-04 | canonical drum-machine example | F-05 | `docs/examples/drum-machine-vue.md:156-208` | Replace the raw-factory example with composable cleanup and timer-cancellation ownership | proposed |
| DOC-FW-05 | public-type/API reference correction | F-06 | `packages/vue/README.md:43-57`; `packages/vue/src/index.ts:1-25` | Vue README composables table | proposed |

Finding counts: critical 0; high 5; medium 1; low 0. Blocking: 5.

Coverage: examined 15 files, skipped 0 files (none).
