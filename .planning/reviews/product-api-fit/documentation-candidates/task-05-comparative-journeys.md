# Task 05 Documentation Candidates

These are audit observations only. No public documentation was changed during this diagnosis-only workstream.

### Candidate: Publish a complete first-intent application recipe
- Source: Task 05 EZ vanilla/React/Vue fixtures
- Audience: application developers
- Product layer: foundation
- Observed friction: A functioning application still needs its own first-intent handler, foreground recovery policy, persisted preferences, and route owner around the public factory APIs.
- Suggested form: recipe
- Suggested content: One vanilla, React, and Vue example that starts a requested action on the eligible click, preserves it on recovery, and distinguishes application-owned visibility policy from library lifecycle.
- Canonical public API: `initAudio`, `useAudioContext`, `useCleanup`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Make the buffered Track boundary explicit in the starter path
- Source: Task 05 `createTrack` long-form fixture
- Audience: application developers
- Product layer: application playback
- Observed friction: The self-contained long-form journey requires a fully decoded input; the fixture provides no public streamed-media route.
- Suggested form: comparison
- Suggested content: Document the buffered media contract, preload/decode implications, and explicit selection boundary for streaming-oriented applications.
- Canonical public API: `createTrack`, `preload`, `isPreloaded`
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Show framework cleanup registration alongside audio creation
- Source: Task 05 React/Vue fixtures
- Audience: framework developers
- Product layer: framework adaptation
- Observed friction: `useCleanup` works after each created resource is explicitly registered, while the factory/binding surface does not remove browser-listener ownership.
- Suggested form: recipe
- Suggested content: Pair creation, registration, native listener teardown, and late-load handling in a route/component example; identify browser-native work the application still owns.
- Canonical public API: `useCleanup`, `useSound`, `useAudioContext`
- Confidence: demonstrated
- Priority signal: blocking

### Candidate: Give a job-scoped selection guide for native, Howler, and Tone
- Source: Task 05 scoped alternative fixtures
- Audience: prospective users
- Product layer: acquisition
- Observed friction: The alternative comparison changes materially by job: native exposes full graph ownership, Howler covers the UI/long-media fixture, and Tone covers synthesis/analysis instead of simple media playback.
- Suggested form: comparison
- Suggested content: State the appropriate job boundaries without claiming a universal winner; link to an equivalent application-ownership checklist.
- Canonical public API: package selection / getting-started guidance
- Confidence: demonstrated
- Priority signal: high-value

### Candidate: Separate structural/runtime automation from listening and device evidence
- Source: Task 05 Playwright probe and UAT preparation
- Audience: contributors
- Product layer: foundation
- Observed friction: Browser automation can prove a handler and cleanup path ran, but cannot establish audible overlap, Safari background behavior, or real iOS resumption.
- Suggested form: testing note
- Suggested content: Provide the headless probe boundary and a concise physical-device UAT companion for audio features.
- Canonical public API: examples test guidance
- Confidence: demonstrated
- Priority signal: supporting

### Candidate: State the current-and-future global-control boundary before the first resource loads
- Source: Task 05 desktop Safari UAT; `setGlobalVolume()` current-tree contract
- Audience: application developers
- Product layer: foundation
- Observed friction: The fixture’s volume slider had no audible effect because the `Track` and `Sound` objects already existed before the managed global bus was first installed; the UI initially overstated the result as a current-and-future pass.
- Suggested form: troubleshooting
- Suggested content: State that global controls must be installed before resource creation for current behavior, show how to route existing instances deliberately, and do not label an invoked call as an audible global-control assertion.
- Canonical public API: `setGlobalVolume`, `muteAll`, `setMasterDestination`, `setDestination`
- Confidence: demonstrated
- Priority signal: blocking

## Tally

- Candidates recorded after deduplication: 6
- Blocking: 3
- High-value: 2
- Supporting/speculative: 1
- Public documentation changed: none
