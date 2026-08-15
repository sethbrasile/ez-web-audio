# Task 03 Documentation Candidates

### Candidate: Choose loading strategy by sound role
- Source: EZA-1000, EZA-1001, EZA-1011, EZA-1013
- Audience: both
- Product layer: application playback
- Observed friction: Short decoded sounds, long media streams, and real-time chunked audio have materially different browser and ownership constraints.
- Suggested form: concept
- Suggested content: Explain the supported loading modes, use cases, and explicitly unsupported real-time/chunked boundary without calling every preload operation “streaming.”
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Preserve the requested sound action through activation recovery
- Source: EZA-1002, EZA-1004, EZA-1006, EZA-1009
- Audience: both
- Product layer: foundation
- Observed friction: Browser policy requires a user gesture and a resumed context can still reject, but a generic initialization screen is not implied by either fact.
- Suggested form: troubleshooting
- Suggested content: Teach the first sound-intent handler, recovery states, and a retry that preserves user intent; document an explicit activation path only for its exceptional workflow.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Separate application-global audio from route-owned scope
- Source: EZA-1003, EZA-1020, EZA-1021, EZA-1023, EZA-1025
- Audience: both
- Product layer: foundation
- Observed friction: Persistent controls and route cleanup conflict unless the owner and cached-view policy are explicit.
- Suggested form: recipe
- Suggested content: Provide paired React/Vue examples for global controls, route disposal, Strict Mode/remount, and KeepAlive deactivation versus disposal.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: State the framework client-only boundary
- Source: EZA-1014, EZA-1020, EZA-1022, EZA-1024
- Audience: human
- Product layer: application playback
- Observed friction: Routed or server-rendered framework applications can load browser-audio code on an invalid lifecycle path.
- Suggested form: troubleshooting
- Suggested content: Mark client-only construction and show the canonical hook/composable lifecycle rather than a module-scope initialization pattern.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Explain graduation boundaries instead of a feature checklist
- Source: EZA-2000, EZA-2002, EZA-2005, EZA-2007, EZA-2009, EZA-2014
- Audience: both
- Product layer: expressive audio
- Observed friction: Effects, analyser data, transport, theory values, and MIDI solve distinct jobs and create different owners.
- Suggested form: comparison
- Suggested content: Map simple playback, effects/analysis, and musical timing to their responsibilities and identify when native Web Audio, Tone, Tonal, or MIDI is the more appropriate boundary.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Make visualization and analysis caller responsibilities visible
- Source: EZA-2009, EZA-2010, EZA-2019, EZA-2020
- Audience: human
- Product layer: expressive audio
- Observed friction: Analyser data alone does not produce a visualization; buffer sizing, frame loop, and rendering/dependency choices remain visible work.
- Suggested form: recipe
- Suggested content: Start with native analyser-to-canvas code, declare buffer sizing and animation ownership, then label third-party companion assumptions.
- Canonical public API: unresolved by audit
- Confidence: demonstrated
- Priority signal: supporting

## Tally

- Candidates recorded: 6
- Blocking: 2
- High-value: 3
- Supporting: 1
- No public documentation was changed in this task.
