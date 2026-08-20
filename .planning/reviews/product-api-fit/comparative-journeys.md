# Comparative Journeys

Compare EZ, native Web Audio, and alternatives against the same north-star application rather than a feature checklist. Record the canonical path, ownership boundary, recovery path, and evidence for each step.

| Journey stage | User outcome | Required comparison evidence | EZ finding | Native / alternative finding |
| --- | --- | --- | --- | --- |
| Interface sounds | Ship roughly twenty responsive UI sounds | Loading, activation, and code path | Pending audit | Pending audit |
| Overlap | Allow independent simultaneous playback | Resource versus playback identity and concurrency | Pending audit | Pending audit |
| Background media | Run longer media with suitable controls | Streaming, pause, seek, and lifecycle model | Pending audit | Pending audit |
| Global controls | Persist volume and mute across application audio | Routing and application ownership | Pending audit | Pending audit |
| Navigation cleanup | Dispose route or component audio safely | Scope boundary and idempotence | Pending audit | Pending audit |
| Mobile recovery | Recover suspended or interrupted browser audio | Intent-bound activation and recovery behavior | Pending audit | Pending audit |
| Expressive extension | Add effect or analysis without replacement | Composition and native interoperation | Pending audit | Pending audit |
| Musical extension | Add synthesis or timing when required | Optionality and continuity of mental model | Pending audit | Pending audit |

## Task 05 public-consumer package record

All three EZ fixtures resolved the packed current-tree artifacts from the task-local temporary directory, rather than importing workspace source. The tarballs are deliberately not committed.

| Package | Packed version | SHA-256 | Public export exercised |
| --- | --- | --- | --- |
| `ez-web-audio` | `0.2.0` | `7a60d3005b70be7f511c2bd4fe9dc1373bfb9e4da1e3318bd4d7f484ae25ff65` | `.` → `dist/index.js`, `dist/index.d.ts` |
| `@ez-web-audio/react` | `0.2.0` | `11243a72cdd1bbafde38dcebe975a2163d06e035c1f530c0c0a00356fb5f8101` | `.` → `dist/index.js`, `dist/index.d.ts` |
| `@ez-web-audio/vue` | `0.2.0` | `ddc7795a6fd8f2615d809a18108241ebdb7f80b48836367b4b0dbdc716fe72aa` | `.` → `dist/index.js`, `dist/index.d.ts` |

Existing sequential `pnpm typecheck` passed before packing. Each fixture built with Vite into task-local temporary output. `pnpm audit --audit-level high` returned no known vulnerability for EZ vanilla/React/Vue and the pinned alternatives (Howler `2.2.4`, Tone `15.1.22`) before browser execution.

## Structural/runtime probe record

The six Chromium probes passed after a red-first fixture correction: the generated WAV helper initially wrote RIFF identifiers with the wrong byte order, so browser decoding rejected the test asset. Correcting that fixture-only test-data bug yielded six passing local probes. This is not a product-code finding. The assertions exercise first intent, three distinct rapid cues, global-control call paths, analyzer/effect graduation, and explicit route cleanup. They do **not** establish audible output, browser background behavior, or physical-device behavior.

## Desktop Safari listening evidence (2026-08-16)

The user executed the vanilla fixture in desktop Safari and recorded results verbatim in the UAT artifact. The first intended action began audio with no generic initialization gate; the ambient cue remained audible with the three distinct UI cues; cleanup stopped audio; and background/foreground caused no reported problem. The user also reported random digital clicks/pops throughout, a volume control with no audible effect, and a mute control that “seems to work.”

The volume result is source-consistent and materially important: the fixture creates every resource before its first `setGlobalVolume()` call, while the public API documents that its managed bus affects instances created afterward only. Thus the observed fixture journey does **not** satisfy the north-star current-and-future global-control requirement. The click/pop report remains a source-level lead rather than a causal library finding: the fixture retriggers the active `Track`, and `Sound.setup()` disconnects that source before attempting its release path. No audio-level isolation has yet separated that ordering from the generated media or Safari itself. Real iOS UAT is user-deferred.

| Fixture | Concepts before first sound | Application-owned activation/recovery | Loading / background decision | Playback and overlap | Global control / cleanup owner | Graduation result | Chromium | WebKit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| EZ vanilla | shared context, `Track`, three `Sound` resources | `initAudio()` in intent handler; manual `visibilitychange` recovery | deterministic 30s WAV passed to `createTrack`; verified buffered fixture path, not streaming | three distinct `Sound` resources are fired quickly; no occurrence handles | module global mute/volume; app removes listener and disposes all resources | `createAnalyzer` + `setAnalyzer` preserves the sound resource | PASS (structural/runtime) | Not run: local WebKit executable did not finish materializing after installer retries |
| EZ React | React owner plus `useAudioContext`, `useCleanup`, core factories | `init()` in intent handler; manual `visibilitychange` listener | same buffered `Track` fixture | three registered `Sound` resources | core globals; app listener plus explicit `disposeAll()` | same analyzer attachment | PASS (structural/runtime) | Not run: local WebKit unavailable |
| EZ Vue | Vue owner plus `useAudioContext`, `useCleanup`, core factories | `init()` in intent handler; manual `visibilitychange` listener | same buffered `Track` fixture | three registered `Sound` resources | core globals; app listener plus explicit `disposeAll()` | same analyzer attachment | PASS (structural/runtime) | Not run: local WebKit unavailable |
| Native Web Audio | context, gain bus, oscillators | explicit `context.resume()` and manual visibility listener | no decoded media abstraction; oscillator baseline only | one oscillator per cue, retained in app `Set` | app master gain and active-node set | analyzer insertion reroutes master graph | PASS (structural/runtime) | Not run: local WebKit unavailable |
| Howler | `Howl` instances and `Howler` global | no separate init; app owns foreground listener | long-form fixture selects Howler `html5` mode | separate `Howl` resources fire together | Howler global mute/volume; app unloads each resource | native analyzer insertion through Howler master graph | PASS (structural/runtime) | Not run: local WebKit unavailable |
| Tone | Tone context/destination, oscillator instances | `Tone.start()` in intent handler; manual visibility listener | intentionally excluded: this is a scoped synthesis/timing comparison, not a long-media baseline | one Tone oscillator per cue | Tone destination global; app disposes oscillators | `Tone.Analyser` connects without replacing oscillator ownership | PASS (structural/runtime) | Not run: local WebKit unavailable |

### Framework-native escape-hatch inventory

The React and Vue fixtures use only their public binding package and public `ez-web-audio` exports. Application code still owns (1) deterministic WAV-blob construction for self-contained test media and (2) the `visibilitychange` listener/recovery policy. Neither fixture manually creates an `AudioContext`, uses a core internal import, or manually schedules a timer.

## Responsibility comparison

The fixture comparison supports only these observed responsibility facts:

- EZ makes loading and basic playback concise, but a persisted app-wide control model, visibility recovery policy, and route owner remain application responsibilities.
- EZ’s current `Track` journey is demonstrably buffered in this fixture; it is not evidence of a streaming route.
- The framework bindings make component disposal convenient when each resource is explicitly registered, but neither removes the application’s ownership choices around first intent and foreground recovery.
- Native Web Audio exposes every routing and cleanup operation. Howler fits the UI/long-media comparison more directly, while Tone fits the synthesis/analysis graduation comparison. This is a task-scoped fit observation, not a replacement recommendation.

### Error recovery and LOC context

Each browser fixture surfaces a thrown intent/action error in its visible journey state; neither the probe nor a headless browser is evidence that an interrupted mobile context resumes audibly. The only explicit automated recovery operation is the application-owned `visibilitychange` listener. Source lines are context only: EZ vanilla 28, EZ React 16, EZ Vue 16, native 17, Howler 7, Tone 7, plus 37 shared journey-harness lines. These small fixtures are deliberately not code-golf comparisons and omit styling, storage, production media delivery, and accessibility work.
