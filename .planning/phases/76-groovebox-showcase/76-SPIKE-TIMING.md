# Groovebox timing

The 32 steps fill eight quarter-note beats in 4/4. One looping Sequence schedules step `i` at beat `i / 4`. The callback reads the current six lanes at scheduling time. All lanes share the resulting AudioContext timestamp.

Transport already applies sixteenth-note swing to Sequence callbacks. An odd step gains `(swingPercent / 100) * (60 / bpm / 4) / 3` seconds. Even steps keep their grid times. Lead notes fall on even steps, one per eighth note. The TransportSequencer demo established the 12-ticks-per-beat grid. The Groovebox uses the same resolution for its playhead and leaves event times at sample precision.

The spike exposed a core tempo discontinuity. At 120 BPM, two elapsed seconds represent four beats. Switching to 60 BPM at that instant previously moved a Sequence back to beat two. The tempo setter now saves elapsed beats before it changes the conversion rate. Pausing saves the same anchor. Regression tests schedule beat 4.25 a quarter second after the change, including a change made during a pause.

Sources and envelopes use the timestamp supplied by Sequence. The worker can schedule the next note before the previous one ends, so each hit owns a single-use source and any gain envelope it needs. Ended sources disconnect themselves. Live edits affect the next unscheduled hit, and lane mute/solo gains also affect audio already playing.

A second defect affected individual notes. With a 300 ms lookahead, a 20 ms attack and 80 ms decay could finish before an Oscillator started. A timed `onPlaySet` also ignored its offset, even for immediate playback. Both controllers now apply each automation offset relative to the scheduled onset. In live Chromium the previously silent oscillator attack, timed buffer pulse and gain ramp peaked at 0.279, 0.265 and 0.223 respectively. All three were silent before onset and after decay.

The scheduled-notes Playwright regression renders the built core package through an OfflineAudioContext at 48 kHz. It checks silence before each onset, increasing amplitude during attack, the oscillator decay and the buffer's timed cutoff. The suspended offline context accepts the entire schedule before rendering starts.
