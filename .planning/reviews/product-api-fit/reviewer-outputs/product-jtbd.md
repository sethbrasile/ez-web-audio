# Product/JTBD Review

## Findings

### Finding 1

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/core/README.md:21
- lens: Product/JTBD — intent-bound activation and canonical first success
- what: The package Quick Start and landing-page recipes execute factories and playback at apparent module scope even though the public lifecycle guidance says the first audio call must occur inside a user-interaction handler.
- why: A new-to-audio developer copying the most prominent recipes can produce blocked or silent first playback, so the advertised three-line success path is not production-valid.
- fix: Correct every related top-level factory/play recipe in one documentation task—`packages/core/README.md:21-29`, `packages/core/README.md:34-48`, `packages/core/README.md:53-63`, `docs/index.md:35-42`, `docs/index.md:44-55`, `docs/index.md:57-65`, `docs/index.md:67-77`, `docs/guide/concepts.md:22-45`, `docs/guide/concepts.md:47-61`, `docs/guide/concepts.md:65-78`, `docs/guide/concepts.md:123-139`, `docs/guide/concepts.md:187-245`, `docs/guide/getting-started.md:136-155`, `docs/guide/getting-started.md:157-184`, `docs/guide/getting-started.md:186-242`, `docs/guide/getting-started.md:244-278`, and `docs/examples/basic-playback.md:105-146`—by enclosing the first factory/play pair in an intent-bearing event or explicitly marking fragments as post-activation, using `docs/guide/getting-started.md:26-37` and `docs/examples/react-integration.md:53-78` as the canonical pattern.

### Finding 2

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: packages/react/README.md:20
- lens: Product/JTBD — first-intent preservation in a framework journey
- what: The React package Quick Start loads and registers the oscillator on the first click but returns without playing it, despite promising that the first interaction starts audio and despite the Vue counterpart playing immediately.
- why: The canonical React path consumes the user's Play intent and requires a second click, creating a framework-specific failure at the first product interaction.
- fix: Replace `packages/react/README.md:21-27` with the returned-instance pattern already demonstrated at `docs/examples/react-integration.md:139-157` so the newly loaded oscillator is registered and played during the same handler, and keep `packages/vue/README.md:20-28` unchanged as the parity reference.

### Finding 3

- severity: high
- layer: product
- reachability: live
- blocking: yes
- file: docs/guide/getting-started.md:310
- lens: Product/JTBD — north-star journey completeness
- what: The public journey never advances from individually owned sounds and per-object gain to a canonical application owner that persists global volume/mute, disposes route-scoped audio, and recovers after mobile interruption.
- why: An experienced frontend developer can copy isolated playback and advanced-feature demos but cannot complete the application-audio foundation from public materials, and this scope establishes a documentation gap rather than proving whether the underlying capabilities are absent.
- fix: Add one production-valid application-audio recipe spanning `docs/guide/getting-started.md:310-360` and `docs/guide/concepts.md:95-121`, then link it from `docs/examples/basic-playback.md:222-226`, `packages/react/README.md:40-64`, and `packages/vue/README.md:41-59`; it must show global persisted volume/mute, explicit app-versus-route ownership, route/component disposal, actionable suspend/interruption recovery, and top-level shutdown using verified public APIs, with any unavailable step recorded as a product-capability gap rather than invented documentation.

### Finding 4

- severity: high
- layer: product
- reachability: live
- blocking: no
- file: docs/index.md:21
- lens: Product/JTBD — practical application-audio wedge and project selection
- what: Public positioning leads with three-line syntax and advanced feature breadth, then explicitly assigns simple UI/game playback to Howler and recommends EZ only when a project needs more than playback.
- why: The messaging obscures the intended practical application-audio wedge and makes the foundation look like a commodity prelude to synthesis rather than the reason to choose the library.
- fix: Reposition the repeated package description at `package.json:7`, `packages/core/package.json:5`, and `docs/index.md:2`, plus `packages/core/README.md:7-9` and `docs/index.md:7-28`, `docs/index.md:80-92`, and `docs/index.md:101-116`, around the concrete job of shipping UI sounds, overlap, background media, global controls, lifecycle recovery, and cleanup, while retaining effects and musical features as graduation and naming explicit unsuitable projects in the comparison.

### Finding 5

- severity: high
- layer: product
- reachability: live
- blocking: no
- file: docs/examples/basic-playback.md:95
- lens: Product/JTBD — long-form media selection
- what: The public decision table recommends `Track` for music, podcasts, and long audio without stating whether it buffers or streams, its loading and memory limits, or when a different media path is required.
- why: A developer cannot judge whether EZ owns the background-media job or may accidentally choose an unsuitable loading strategy, while the frozen public scope does not establish whether this is only a documentation gap or a missing capability.
- fix: Define the `Track` operating mode and suitability consistently at `packages/core/README.md:32-49`, `docs/guide/getting-started.md:88-115`, `docs/guide/concepts.md:47-63`, and `docs/examples/basic-playback.md:36-103`; if it buffers/decodes the full asset, say so and provide the canonical streamed-media alternative or an explicit unsupported-project boundary.

### Finding 6

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: docs/guide/concepts.md:22
- lens: Product/JTBD — resource/playback identity and overlap continuity
- what: The core explanation calls `Sound` both the reusable loaded object and the thing being played, notes that every `play()` creates another source, but never explains how one active occurrence is identified, observed, stopped, faded, or completed.
- why: The simple overlap story becomes a conceptual cliff as soon as an application needs per-occurrence lifecycle, even though the advanced React material clearly teaches the analogous `VoiceHandle` concept for polyphony.
- fix: Add a resource-versus-playback concept and canonical per-occurrence recipe at `docs/guide/concepts.md:22-35` and `docs/examples/basic-playback.md:91-115`, reconcile the same overlap wording at `packages/core/README.md:19-30` and `docs/guide/getting-started.md:106-115`, and either document the existing public playback handle or explicitly classify its absence as a product-capability gap instead of implying that overlap alone completes concurrency ownership.

### Finding 7

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: docs/guide/getting-started.md:317
- lens: Product/JTBD — generic initialization UI
- what: The guide's “Complete Example” places all audio construction and UI wiring behind a dedicated `#start` interaction, despite earlier guidance that the user's first audio action should initialize audio without a separate gate.
- why: This prominent end-to-end example can teach humans and coding agents to turn a browser constraint into an infrastructure-themed start screen even when Play or Notify already carries audio intent.
- fix: Refactor `docs/guide/getting-started.md:310-350` so the first real Play or Notify action acquires activation and preserves that action, or explicitly frame the button as an exceptional immersive “Enter with sound” decision; keep the exceptional warm-up examples at `docs/guide/getting-started.md:71-86` and `docs/examples/react-integration.md:80-96` labeled as secondary paths.

## Documentation opportunity tally

| source | affected audience | product layer | observed friction | recommended documentation form | supporting fixture or finding | confidence | priority | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Product/JTBD review | Vanilla and package-README implementers | Audio foundation | Prominent snippets omit the eligible interaction that makes first playback valid | recipe — intent-bound first playback plus a short counterexample | Finding 1; `packages/core/README.md:21-29`; `docs/guide/getting-started.md:58-69` | demonstrated | high | candidate |
| Product/JTBD review | React developers | Application playback / framework integration | First Play click loads but does not play in the package Quick Start | recipe correction — preserve first intent with the returned instance | Finding 2; `packages/react/README.md:20-27`; `docs/examples/react-integration.md:139-157` | demonstrated | high | candidate |
| Product/JTBD review | Frontend application owners in vanilla, React, and Vue | Audio foundation | No continuous recipe covers global preferences, scope cleanup, or interruption recovery | recipe plus concept — one north-star application ownership journey | Finding 3; `docs/guide/getting-started.md:310-360`; `docs/guide/concepts.md:95-121` | demonstrated documentation gap; capability unknown | high | candidate |
| Product/JTBD review | Library evaluators and coding agents | Product selection across all layers | Selection language frames EZ as the middle option only when advanced features exceed playback | comparison — jobs, ownership, and explicit suitable/unsuitable project types | Finding 4; `docs/index.md:101-116` | demonstrated | high | candidate |
| Product/JTBD review | Developers shipping background music, podcasts, or other long media | Audio foundation / application playback | `Track` is recommended for long media without a declared buffering or streaming contract | concept plus comparison — buffered versus streamed media and selection limits | Finding 5; `docs/examples/basic-playback.md:95-103` | demonstrated documentation gap; capability unknown | high | candidate |
| Product/JTBD review | Developers managing overlapping UI/game sounds | Application playback | Reusable sound identity and active playback occurrence are not distinguished | concept plus recipe — resource, occurrence, and per-occurrence lifecycle | Finding 6; `docs/guide/concepts.md:22-35` | demonstrated documentation gap; capability unknown | medium | candidate |
| Product/JTBD review | Humans and coding agents learning activation | Audio foundation | Complete example suggests a generic start gate without stating an exceptional reason | counterexample — first audio intent versus exceptional “Enter with sound” | Finding 7; `docs/guide/getting-started.md:310-350` | probable | medium | candidate |

Coverage: examined 15 files, skipped 0 files (the external research synthesis and evidence records were intentionally outside the frozen scope and are not counted).
