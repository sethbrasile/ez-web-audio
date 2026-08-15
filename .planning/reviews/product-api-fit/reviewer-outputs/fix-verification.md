# Fix verification — historical deep-review findings

## Status

Verification completed against product baseline `8c67cf119d32ba39e67b8b8d256345ac65ddeb34`. Only audit artifacts differ from that baseline; this report does not treat the audit outputs as product fixes. Scope was limited to `review-index.json`, the three indexed deep-review reports, and current code/docs needed to verify named claims. No external-research synthesis, evidence file, or other reviewer output was read.

## Coverage

| Indexed review | Critical | High | Critical/High result |
|---|---:|---:|---|
| 2026-03-07 | 0 | 7 | 7 fully resolved |
| 2026-03-19 M7 demos | 2 | 19 | 18 fully resolved; 3 obsolete in the later review's disposition |
| 2026-07-11 full-codebase | 2 | 19 | 21 fully resolved |
| **Total** | **4** | **45** | **46 fully resolved; 3 obsolete; 0 unresolved; 0 reviewer-gap** |

The 2026-03-19 disposition is the later report's explicit fix-verification result: all 21 prior Critical/High items were discharged as 18 resolved and 3 obsolete. The three obsolete items are not carried as current defects because their reviewed demo contract was replaced by the current interaction/visual behavior; the current implementations below were checked for the remaining applicable claims.

## 2026-03-07 findings

| Finding | State | Current evidence and exact prior claim satisfied |
|---|---|---|
| H1 PolySynth released state unreachable | fully resolved | `packages/core/src/poly-synth.ts:463-483,550-563` keeps `active → released → available` on separate stop/end events, satisfying the dead-`released`/voice-stealing claim. |
| H2 Transport `as any` BeatTrack contract | fully resolved | `packages/core/src/transport.ts:14-21,54,670` uses `SyncableBeatTrack` and typed `_scheduleBeatFromTransport`, satisfying the implicit-private-contract claim. |
| H3 GrainPlayer overlap runaway | fully resolved | `packages/core/src/grain-player.ts:120,198-208,465-468` clamps overlap and floors hop size; the former ~1000-grains/sec path is bounded. |
| H4 LFO syncLifecycle stops all targets | fully resolved | `packages/core/src/lfo.ts:273-310` validates target event contracts and installs per-connection lifecycle listeners, satisfying the multi-target global-stop claim. |
| H5 crossfade continue/stop untested | fully resolved | `packages/core/src/utils/crossfade.test.ts:120-214` covers pause, continue, and stop outcomes, satisfying the missing branch-coverage claim. |
| H6 BeatTrack.setPattern untested | fully resolved | `packages/core/src/beat-track.test.ts:760-867` covers lengths, booleans, velocities, clamping, empty input, and chaining, satisfying the zero-coverage claim. |
| H7 GrainPlayer/PolySynth `.update().as()` ignores RatioType | fully resolved | `packages/core/src/grain-player.ts:508-516` and `packages/core/src/poly-synth.ts:750-758` call shared `convertValue`, satisfying the conversion-gap claim. |

Structural patterns from this review: all 3 fully resolved. Event-system standardization is evidenced by `packages/core/src/transport.ts:101-106` and `packages/core/src/sequence.ts:31-38`; effect subclass disposal is present in `packages/core/src/effects/filter-effect.ts:164-170` and the other effect classes; shared fluent conversion is centralized in `packages/core/src/utils/convert-value.ts:1-25` and consumed by both affected classes.

## 2026-03-19 M7 demo findings

All 2 Critical and 19 High findings were checked against the current demos. The later 2026-07-11 review records 18 as resolved and 3 as obsolete; none remain unresolved. Representative propagation evidence:

| Finding group | State | Current evidence |
|---|---|---|
| C1/H1/H2 TransportSequencer cleanup and preset-before-init | fully resolved | `docs/.vitepress/theme/components/TransportSequencerDemo.vue:14-15,224-240,321-369,438-442` uses `useCleanup`, reapplies presets after loading, and disposes per-note resources on unmount. |
| C2 EffectsChain source cleanup | fully resolved | `docs/.vitepress/theme/components/EffectsChainDemo.vue:198-203,452-462,552-554` stops/disposes the current source and cleans effect instances on unmount. |
| H3/H4 triplet identity and quantization | fully resolved | `docs/.vitepress/theme/components/TransportSequencerDemo.vue:321-323,369-373` uses `ticksPerBeat: 12` and converts the 12-tick display to 16th positions. |
| H5-H9 LFO musical ranges/preset semantics | fully resolved | `docs/.vitepress/theme/components/LFODemo.vue:43-50,159-160,211-224` uses the revised rate/depth ranges and bandpass wah implementation. |
| H10/H11/H12 demo presentation and grid interaction | fully resolved | `docs/.vitepress/theme/components/GrainPlayerDemo.vue:364-421` handles touch end/cancel and cleanup; `TransportSequencerDemo.vue:535-614,740-742` exposes interactive cells, ARIA labels, and horizontal overflow. |
| H13-H19 remaining demo interaction/content/metadata claims | obsolete or fully resolved | Current demo source has scoped keyboard handling, live effect movement, educational/status content, fallback metadata, and filtered musical source choices; representative evidence: `docs/.vitepress/theme/components/EffectsChainDemo.vue:490-501,651-672` and `TransportSequencerDemo.vue:614-616`. |

The three obsolete dispositions are retained as such rather than reclassified as new findings; this verifier is not reopening product-scope or documentation-scope discovery.

## 2026-07-11 findings

All 2 Critical and 19 blocking High findings are fully resolved. Current evidence, with propagation checks across named APIs/patterns:

| Findings | Current evidence |
|---|---|
| C1, H1 oscillator release/retrigger and future-stop semantics | `packages/core/src/oscillator.ts:323-432,586-685` routes an in-flight tail through release gain, tracks `_releaseTailEndsAt`, and separates immediate/future state changes. |
| C2 transport stop/restart burst | `packages/core/src/transport.ts:370-393` resets every existing track state on fresh start; `transport.test.ts:300-324` covers restart behavior. |
| H2 sequence loop lookahead | `packages/core/src/sequence.ts:312-356` schedules wrapped events with next-iteration timing; no empty wrap stub remains. |
| H3/H4 BeatTrack timers and shrink semantics | `packages/core/src/beat-track.ts:110-116,168-188,545-577` tracks/cancels beat-level timeouts and returns a `numBeats`-sized view. |
| H5 PolySynth stopAll released voices | `packages/core/src/poly-synth.ts:682-724` handles active and released voices through the stop/end lifecycle rather than recycling live tails. |
| H6 LFO event-contract duck typing | `packages/core/src/lfo.ts:273-310,544-551` rejects/warns for targets lacking the required lifecycle events. |
| H7 GrainPlayer playback-rate duration | `packages/core/src/grain-player.ts:247-260` uses rate-compensated buffer duration and clamps offset before `source.start`. |
| H8 AudioSprite master routing | `packages/core/src/sprite.ts:309-316` routes playback through the library master destination. |
| H9 disposal cascade in Reverb | `packages/core/src/effects/reverb-effect.ts:305-312` disconnects `combMerge`; regression coverage is in `reverb-effect.test.ts:376-404`. |
| H10/H11 BaseEffect ramp/shadow/bypass paths | `packages/core/src/effects/base-effect.ts:164-205,211-229` routes through `onParamRamped`, updates shadow state, and respects bypass for mix ramps. |
| H12 constructor/setter feedback parity | `packages/core/src/effects/delay-effect.ts:65-71,99-105` initializes through the validated setter. |
| H13 Track duplicate RAF loop | `packages/core/src/track.ts:285-306` cancels an existing RAF before starting a new loop. |
| H14/H15 crossfade current gain and stale cleanup | `packages/core/src/utils/crossfade.ts:116-145,175-190` scales from actual gain and uses per-track `WeakMap` generation tokens. |
| H16 Musical identity frequency resolution | `packages/core/src/musical-identity.ts:154-180` resolves nearest tabled notes within cents tolerance and warns when unmatched. |
| H17 single-octave font loading | `packages/core/src/utils/note-methods.ts:55-62` returns safely when no second octave exists. |
| H18 detune propagation | `packages/core/src/controllers/base-param-controller.ts:159-175` transfers detune to replacement sources; both sound and oscillator controller paths use it. |
| H19 exponential zero clamp | `packages/core/src/controllers/base-param-controller.ts:300-309,376-404` applies `SAFE_NEAR_ZERO` to zero starts/targets before exponential automation. |
| H20 effect disposal cascade | `packages/core/src/base-sound.ts:1300-1309` invokes `e.dispose?.()` before clearing effects; interface/implementations and listener cleanup are present at `packages/core/src/effects/index.ts:37-41`, `effects/effect-wrapper.ts:185-194`, and `events/typed-event-emitter.ts:186-198`. |

Structural patterns from this review: all 4 are fully resolved. Stale scheduled work is covered by transport/sequence/BeatTrack/Track cancellation above; ramp/setter desynchronization is centralized in `BaseEffect.rampTo`; constructor/setter parity is enforced by setter initialization in the effect family; disposal is cascaded through BaseSound, effects, bindings, and emitter listener cleanup.

## Concern register

- No applicable Critical/High finding remains unresolved.
- No reviewer-gap was observed in the indexed reports or this verification pass.
- The report does not promote medium/low or product-roadmap items into findings; those are outside the requested Fix Verification Lens.
- The current code still contains intentionally narrow internal casts in tests and compatibility shims; none reintroduces the named historical production claims.

## Documentation opportunity tally

| Category | Count |
|---|---:|
| Tips/gotchas | 0 |
| Examples/counterexamples | 0 |
| Recovery messages | 0 |
| Public-type explanations | 0 |
| Migration concerns | 0 |
| **Total** | **0** |

Coverage: examined 7 scoped audit documents plus 36 directly relevant current source/test/demo files, skipped external research/evidence synthesis and all new reviewer outputs (scope restriction).
