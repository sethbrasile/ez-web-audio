# Groovebox timing

The 32 steps fill eight quarter-note beats in 4/4. One looping Sequence schedules step `i` at beat `i / 4`. The callback reads the current six lanes at scheduling time. All lanes share the resulting AudioContext timestamp.

The Groovebox sets the Transport swing subdivision to an eighth note. Steps 2, 6, 10 and the other offbeat eighths (zero-based) gain `(swingPercent / 100) * (60 / bpm / 2) / 3` seconds. The other steps keep their grid times. At 90 BPM and 55% swing, Boom Bap’s regular hi-hats alternate about 394 and 272 ms apart. All lanes share these timestamps. The playhead uses the same audio clock and advances on the first animation frame after each step becomes due. Stop cancels pending playhead updates.

The spike exposed a core tempo discontinuity. At 120 BPM, two elapsed seconds represent four beats. Switching to 60 BPM at that instant previously moved a Sequence back to beat two. The tempo setter now saves elapsed beats before it changes the conversion rate. Pausing saves the same anchor. Regression tests schedule beat 4.25 a quarter second after the change, including a change made during a pause.

Sources and envelopes use the timestamp supplied by Sequence. The worker can schedule the next note before the previous one ends, so each hit owns a single-use source and any gain envelope it needs. Ended sources disconnect themselves. Live edits affect the next unscheduled hit, and lane mute/solo gains also affect audio already playing.

A second defect affected individual notes. With a 300 ms lookahead, a 20 ms attack and 80 ms decay could finish before an Oscillator started. A timed `onPlaySet` also ignored its offset, even for immediate playback. Both controllers now apply each automation offset relative to the scheduled onset. In live Chromium the previously silent oscillator attack, timed buffer pulse and gain ramp peaked at 0.279, 0.265 and 0.223 respectively. All three were silent before onset and after decay.

The scheduled-notes Playwright regression renders the built core package through an OfflineAudioContext at 48 kHz. It checks silence before each onset, increasing amplitude during attack, the oscillator decay and the buffer's timed cutoff. The suspended offline context accepts the entire schedule before rendering starts.
