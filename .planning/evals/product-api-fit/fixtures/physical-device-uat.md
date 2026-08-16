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

- Desktop Safari: not yet run by user.
- iOS Safari: not yet run by user.
- Interpretation rule: leave an item `not run` unless the user supplies its result verbatim.
