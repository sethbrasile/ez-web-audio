# Phase 76 verification

On December 1, 2026, the production build delivered the compact homepage player and the full six-lane editor. Seth approved implementing both Phase 76 plans while the candidate listening checkpoint was open.

| Planned behavior | Observed result |
| --- | --- |
| Play starts audio on the first gesture | The homepage and editor rendered with zero audio requests before Play. In Chromium, all three presets produced a master peak above 0.37 and below 0.45. Muting every lane and pressing Stop each returned the meter to zero. |
| Six instruments and two effects produce distinct output | All six isolated lanes rendered a signal. A muted clap rendered zero. After a lead note ended, the dry signal fell to zero while delay and reverb produced peaks of 0.072 and 0.013. |
| Timing follows the transport and swing | At 90 BPM the Boom Bap hats alternated between 272 and 394 ms at 55% swing. The playhead uses the scheduled onset. Running and paused tempo changes preserve the sequence position. |
| Patterns remain editable and shareable | Chromium changed a drum step before Play, carried the preset and edit from the homepage to the editor, then reopened the shared URL in a fresh page. State, preset and URL validation passed 11 unit tests. |
| The layout works on desktop and touch | Twelve screenshots cover both instruments in light and dark at 1280, 390 and 320 px. The full editor shows both bars on desktop. The mobile grid scrolls inside the panel with 44 px touch targets. |
| Other desktop engines can play and stop | Firefox 146.0.1 and WebKitGTK 2.52.6 reached master peaks of 0.426 and 0.439 on first Play. In both, Stop returned the playhead to idle and the meter to zero. |

Strict typechecking, lint, the workspace unit suite, the packed consumer install and the production docs build passed. The production Chromium suite passed 109 tests with retries disabled at the Phase 76 checkpoint. Package, demo and release checks run in [pull request CI](https://github.com/sethbrasile/ez-web-audio/pull/1/checks).

The [engine measurements](76-01-SUMMARY.md), [timing results](76-SPIKE-TIMING.md) and [layout checks and screenshots](76-02-SUMMARY.md) record the individual runs. Seth’s listening pass covers preset balance and feel. Physical iOS playback remains part of candidate acceptance.
