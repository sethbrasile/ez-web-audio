# Task 05 Physical-device UAT — user-run only

This script is intentionally not executed by the audit agent. Record each result verbatim; do not infer an audible/device pass from the Chromium probe.

## Desktop Safari

1. Open the EZ vanilla fixture and click **Play ambient cue** once. Record whether the requested cue begins without a generic initialization screen.
2. Click **Trigger three UI cues** while the cue is active. Record what is audibly simultaneous, interrupted, or silent.
3. Change Volume, toggle Mute, then trigger cues again. Record the effect on already-active and later playback.
4. Click **Attach analyzer/effect**, then **Leave audio route**. Record audible behavior and any console/UI failure.
5. Background/foreground the browser once while audio is active. Record the exact resumed, stopped, or error behavior.

## Real iOS device

1. Repeat steps 1–3 in Safari on a real device.
2. Lock/unlock or background/foreground once while audio is active. Record exact behavior after return.
3. Navigate away from the fixture and back, then run the first intent once more. Record playback, mute/volume persistence, and any required extra tap.

## Result log

- Desktop Safari:
Through all audio tests in safari I'm surprised at the amount of random digital clicks/pops

1. Open the EZ vanilla fixture and click **Play ambient cue** once. Record whether the requested cue begins without a generic initialization screen.
  - works no init screen, just starts from play button, good
  - there are some clicks/pops
2. Click **Trigger three UI cues** while the cue is active. Record what is audibly simultaneous, interrupted, or silent.
  - the ambient cue is audible, then when I click the "three ui cues" button, a chord of tones plays for a moment along with ambient
3. Change Volume, toggle Mute, then trigger cues again. Record the effect on already-active and later playback.
  - volume has no effect
  - mute seems to work
4. Click **Attach analyzer/effect**, then **Leave audio route**. Record audible behavior and any console/UI failure.
- no failure, graduation changes to "resource-preserved" when I add the analyzer, audio stops when I click "leave" - cleanup changes to "complete"
5. Background/foreground the browser once while audio is active. Record the exact resumed, stopped, or error behavior.
- has no problem with background with audio active


- iOS Safari: deferred by user on 2026-08-16 pending desktop-Safari review/triage.
- Interpretation rule: leave an item `not run` unless the user supplies its result verbatim.

## Audit triage (not user listening results)

- The desktop Safari notes above are the preserved primary evidence. They show direct intent-bound playback, audible distinct-resource overlap, successful cleanup, and a working foreground return in this fixture.
- The observed no-op volume slider is consistent with the current public contract: the fixture creates its `Track` and `Sound` resources before calling `setGlobalVolume()`, while the managed global bus affects only instances created after its first use. It is therefore evidence that the frozen north-star requirement—persisted controls affecting current and future playback—is not met by this fixture/current API sequence. The qualified note that mute “seems to work” is preserved as supplied; it is not promoted to a contradictory pass claim.
- The reported clicks/pops are a reproducible listening concern, but this audit has not isolated a single cause. One source-level lead is that the fixture retriggers the active `Track` on overlap and analyzer actions; `Sound.setup()` first disconnects the old active source, then attempts its 50ms release route. That ordering can introduce a discontinuity, but requires a dedicated audio-level reproduction before it becomes a product finding.
