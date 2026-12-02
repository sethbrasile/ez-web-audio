# Groovebox engine, state and presets

The two-bar instrument combines kick, snare, hi-hat, a noise clap, filtered synth bass and a minor-pentatonic lead. House, Boom Bap and Breaks each have a distinct second bar. The serialized state includes all lanes, tempo, swing, waveform, arp, mixer and effects. The share codec validates incoming patterns before the engine uses them.

First play loads the repository's drum samples and a white-noise buffer through the Vue bindings. The Transport and a looping Sequence share a 32-step grid. Edits take effect during playback. Lane gains feed a dry path plus fully wet delay and reverb returns. Every path passes through the docs master limiter and meter. Stop fades the Groovebox output over eight milliseconds, stops pending hits, and clears both effects before the next run.

## Scheduling and binding decisions

One Sequence callback per sixteenth reads the current pattern. Each hit gets its own Sound or Oscillator so overlapping notes have independent gain automation. The clap uses three timed attacks. The bass and lead use a short linear attack and exponential decay. All six lanes call `playAt` with the Sequence timestamp. The pitched voices and clap also give their single-use source an exact stop after the envelope ends.

The Vue bindings own the long-lived sample, white-noise, Transport and Sequence instances. The mixer disposes each instrument when its source ends. On unmount it releases outstanding voices and resets the bindings, including pending loads. Core timing regressions for live tempo edits and scheduled note onsets are described in 76-SPIKE-TIMING.md.

## Audio measurements

A headless Chromium OfflineAudioContext rendered the mixer with the repository's samples and the same clap noise/envelope construction. All levels are linear sample amplitudes. Noise changes slightly on each render.

| Lane | Peak |
| --- | ---: |
| Kick | 0.162 |
| Snare | 0.260 |
| Hi-hat | 0.087 |
| Clap | 0.122 |
| Bass | 0.189 |
| Lead | 0.108 |

The five deterministic lane waveforms each correlated above 0.99999 with the original native implementation. The clap uses fresh noise. A muted clap rendered zero. In the 350–650 ms window after a single lead hit, the dry path reached zero. Delay produced a 0.072 peak and reverb produced 0.013. Two-bar preset renders measured House at 0.424 peak / 0.053 RMS, Boom Bap at 0.394 / 0.042, and Breaks at 0.400 / 0.048.

On the live docs page, switching between the three presets twice during playback produced peaks of 0.419, 0.385, 0.377, 0.413, 0.387 and 0.401 in successive 2.4-second windows, with no browser errors. Chromium counted 190 started sources and 190 ended sources after Stop, with at most 24 live at once. Before the core tempo correction a live tempo change had produced a 1.014 peak on Breaks.

After switching to swung eighths, live preset peaks measured 0.441 for House, 0.379 for Boom Bap and 0.394 for Breaks. At 90 BPM and 55% swing, Boom Bap’s hats alternated between 272 and 394 ms. The earlier version played straight 333 ms intervals. The playhead now follows the same scheduled onset as the audio.

The state, presets and codec passed 11 tests. Sequence and Transport passed 128 tests, including the new running and paused tempo-change cases. Seth's listening pass covers the musical balance, swing feel and preset choices.
