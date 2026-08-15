# Task 04 Documentation Candidates

These are evidence-linked suggestions only. They do not authorize a public-documentation edit during the diagnosis-only workstream.

### Candidate: Define resource versus playback occurrence
- Source: architecture finding 1; resources RPB-1
- Audience: both
- Product layer: application playback
- Observed friction: A reusable `Sound` is documented as overlapping while controls, state, and events identify only its newest node.
- Suggested form: concept
- Suggested content: Explain reusable media, a single active playback, and overlapping occurrence identity; show either per-voice handles or the precise retrigger limitation after the API decision.
- Canonical public API: `createSound`, `Sound.play`, `Sound.stop`, `Sound.on`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Teach session routing, current/future controls, and recovery
- Source: architecture finding 2; lifecycle LA-03/LA-05; DOC-LA-02/03
- Audience: both
- Product layer: foundation
- Observed friction: Global mute/volume and custom routing depend on setup order, and closed/interrupted context recovery lacks one actionable story.
- Suggested form: recipe
- Suggested content: Show a stable session/master owner, persisted-control behavior for current and future audio, custom-destination composition, and separate suspended/interrupted/closed recovery paths.
- Canonical public API: `initAudio`, `setGlobalVolume`, `muteAll`, `setMasterDestination`, `setDestination`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Publish buffered-versus-streamed media boundaries
- Source: architecture finding 3; Product/JTBD finding 5; resources preload boundary
- Audience: both
- Product layer: application playback
- Observed friction: `Track` is positioned for long media although the implementation is buffer-decoded and no streaming capability is stated.
- Suggested form: comparison
- Suggested content: State the current buffered contract, memory/loading tradeoff, preload-cache boundary, and either the canonical streamed path or explicit unsuitable-project boundary.
- Canonical public API: `createTrack`, `preload`, `isPreloaded`
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Make first intent produce the first sound
- Source: Product/JTBD findings 1/2; lifecycle LA-01; framework F-01
- Audience: both
- Product layer: foundation
- Observed friction: Prominent snippets lack an eligible interaction, the React Quick Start returns after loading, and adapter init defers activation through dynamic import.
- Suggested form: recipe
- Suggested content: Give vanilla, React, and Vue first-audio-intent recipes that preserve the action, avoid a generic init gate, and explain retry after rejected/foreground activation.
- Canonical public API: `createSound`, framework factories, `initAudio`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Declare framework scope and late-load cleanup
- Source: architecture finding 4; framework F-02–F-05; DOC-FW-02/03/04
- Audience: both
- Product layer: application playback
- Observed friction: Factory wrappers look lifecycle-managed while late asynchronous creation, route caching, and example timers fall outside a durable owner.
- Suggested form: recipe
- Suggested content: Document route-owned versus app-global audio, cleanup of late load results, reset/retry semantics, Vue KeepAlive behavior, and the raw-factory escape hatch for ephemeral voices.
- Canonical public API: `useCleanup`, `useSound`, `reset`, `useEnsureLoaded`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Show complete analyzer/effect and transport disposal paths
- Source: architecture findings 5–7
- Audience: both
- Product layer: expressive audio
- Observed friction: Graph attachment, animation loops, external effect adapters, and musical-clock dependents have no single ownership/disposal explanation.
- Suggested form: API reference
- Suggested content: Show attach/use/detach/dispose for analyzer/effects and state the ownership cascade for Transport, Sequence, and BeatTrack.
- Canonical public API: `createAnalyzer`, `setAnalyzer`, `createTransport`, `createSequence`
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Correct package selection and metadata signals
- Source: agent/public APS-01/02; Product/JTBD finding 4; DOC-APS-02
- Audience: both
- Product layer: acquisition
- Observed friction: Structured metadata reports a different version and framework READMEs promise wrappers that are not exported, while selection guidance lacks a native-Web-Audio counterexample.
- Suggested form: comparison
- Suggested content: Derive version signals from one source, list actual adapter coverage, and state when native Web Audio, Howler, or Tone is more suitable.
- Canonical public API: package root exports; `llms.txt` routing
- Confidence: demonstrated
- Priority signal: high-value

## Tally

- Candidates recorded after deduplication: 7
- Blocking: 4
- High-value: 3
- Supporting/speculative: 0
- Public documentation changed: none
