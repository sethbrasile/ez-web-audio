# External Developer Friction and Competitive Ownership

## Corpus and confidence boundary

This synthesis uses 45 eligible observations from the 47 captured records. It separates documented platform/library capability from user-frequency claims: official documentation demonstrates a responsibility or constraint, while issue reports only demonstrate a reported, configuration-specific concern. `EZA-1015` and `EZA-2011` are excluded after primary verification did not support their original implications.

The corpus satisfies the floor (30+ records, official browser material, four-plus ecosystems, and no issue tracker concentration above 40%). Its strongest contemporary evidence is browser policy, framework lifecycle, and documented library surface—not prevalence or satisfaction data. Recent material is emphasized where available; stable reference material is retained only for enduring platform boundaries.

## Jobs ranked by frequency × intensity

| Rank | Distinct developer job | Frequency × intensity | Evidence | Confidence |
| --- | --- | --- | --- | --- |
| 1 | Make requested sound play on the first meaningful interaction and recover safely from blocked/suspended state | High × high | `EZA-1002`, `EZA-1004`–`1008`, `EZA-1009`, `EZA-1016`–`1018`, `EZA-2001` | demonstrated platform constraint; probable mobile edge-case burden |
| 2 | Choose the correct loading/playback model for short overlap, long-form media, and real-time audio | High × high | `EZA-1000`, `EZA-1001`, `EZA-1011`–`1013`, `EZA-1019` | demonstrated boundary |
| 3 | Keep audio and listeners owned correctly through React/Vue routing, remounting, SSR, and cached views | High × high | `EZA-1014`, `EZA-1020`–`1025` | demonstrated framework lifecycle contract; probable third-party integration concern |
| 4 | Give users persistent global controls while retaining per-playback/per-group control | Medium × high | `EZA-1003`, `EZA-1012` | demonstrated need and documented Howler control shapes |
| 5 | Add analysis/effects without hiding graph, data-buffer, render-loop, and cleanup ownership | Medium × medium | `EZA-2005`, `EZA-2009`, `EZA-2010`, `EZA-2018`–`2020` | demonstrated native/library boundaries |
| 6 | Graduate from application playback to musical scheduling/instruments without conflating the layers | Medium × medium | `EZA-2000`–`2008`, `EZA-2012`–`2015` | demonstrated scope boundaries |

## Friction themes, triggers, and outcomes

| Theme | Trigger | Desired outcome | Confidence | Notes |
| --- | --- | --- | --- | --- |
| Intent-bound activation is a product behavior, not setup UI | First sound click/tap, resume after interruption | The intended action is preserved or retriable; no generic infrastructure gate | demonstrated | Browser policy requires a gesture, but does not require a separate initialization screen. |
| Loading strategy is a capability choice | UI sound, background track, or live/chunked source | Short decoded sample, long media stream, and real-time source are visibly distinct | demonstrated | `EZA-1013` limits its claim to a requested real-time chunked-stream boundary. |
| Audio scope must follow application ownership | Route navigation, remount, SSR, KeepAlive/deactivation | Route-owned activity cleans up while global audio has deliberate persistence | demonstrated | Framework docs establish cleanup/client boundaries; the exact EZ behavior remains for Task 4/5. |
| Global and local playback controls solve different jobs | User mutes app, adjusts volume, or controls one sound group | Current and future sounds respect a session-level policy without destroying local control | demonstrated | Does not demonstrate an EZ gap by itself. |
| Musical systems are separate from playback foundation | Effects, analyser, transport, MIDI, sampling, AI-generated sequence | Developers can add the needed capability without importing a DAW model for ordinary UI sound | demonstrated | Evidence supports scope distinctions, not a feature roadmap. |

## Alternatives and responsibility ownership

| Alternative | Documented responsibility owned | Responsibility delegated / escape hatch | Unsuitable project types or caveat | Evidence |
| --- | --- | --- | --- | --- |
| Native Web Audio + HTML media | Browser gesture policy, `AudioContext` state, media streaming, analyser data | App owns loading selection, user controls, lifecycle, graph/disposal, render loop | Teams that do not want to own browser/audio lifecycle detail | `EZA-1000`–`1007`, `EZA-2009`, `EZA-2019` |
| Howler | Compact playback API, group/global controls, per-sound IDs, documented unlock/idle/node-pool behavior | App still owns product UI, route/SSR boundary, persistence, and application-specific recovery | Real-time chunked WebSocket audio; exact mobile behavior needs target-device testing | `EZA-1009`–`1014` |
| Tone | Musical transport, synthesis/effects graph, polyphony/sampler abstractions, parameter scheduling | App owns entry UX, readiness timing, application route scope, and non-musical product controls | Simple app-sound-only products that do not need musical time/instruments | `EZA-2000`–`2006`, `EZA-2018` |
| Tonal / Web MIDI / Magenta / Meyda | Theory values, device messages, model/event generation, or feature extraction | Renderer, audio graph, browser compatibility, and product playback policy | Any use expecting theory/MIDI/model/analysis utilities to be a complete playback framework | `EZA-2007`–`2017` |
| Do nothing / custom code | Exact project-specific ownership and behavior | Team owns all cross-browser lifecycle, tests, documentation, and recovery | Products where the recurring audio concerns outweigh a bespoke implementation's maintenance cost | Inference from documented native responsibilities; validate against project needs |

## Segment separation

Application-audio users need reliable interface sound, media, routing, recovery, and controls. Musical-tool users additionally choose timing, synthesis, polyphony, MIDI, analysis, or model integration. These are related but not interchangeable jobs: a transport does not replace global application ownership, and a playback helper does not replace a musical scheduler. The evidence does not justify treating advanced musical breadth as compensation for a weak application-audio foundation.

## Bias, recency, and research gaps

- Official documentation demonstrates intended behavior but not satisfaction or real-world prevalence.
- Issue trackers overrepresent failure, have sparse reproduction detail, and cannot establish either a competitor defect rate or an EZ gap; their claims stay probable/possible.
- Package pages and public repositories provide surface/entity signals, not reliable maintenance or adoption scores by themselves.
- The corpus has no user interviews, longitudinal app telemetry, physical-device listening results, or representative public-project teardown. Those gaps remain for Task 5 and the future live/UAT portion.
- Comparative ownership remains provisional until Task 4 verifies EZ's public responsibilities and Task 5 executes equivalent journeys.
