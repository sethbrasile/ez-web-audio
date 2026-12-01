<script setup lang="ts">
import { useOscillator, useSound } from '@ez-web-audio/vue'
import { getAudioContext } from 'ez-web-audio'
import { withBase } from 'vitepress'
import { onUnmounted, ref } from 'vue'
import DemoFrame from './kit/DemoFrame.vue'
import SegmentDisplay from './kit/SegmentDisplay.vue'
import TriggerPad from './kit/TriggerPad.vue'

const error = ref('')
const countdownActive = ref(false)
const countdownValue = ref(1)
const timelineNotes = ref(0)
const sequencePlaying = ref(false)
const chordPlaying = ref(false)

const immediate = useSound()
const delayed = useSound()
const sequence = ['click', 'Db5', 'Eb5'].map(name => ({ name, voice: useSound() }))
const chord = [261.63, 329.63, 392].map(frequency => ({ frequency, voice: useOscillator() }))
const frames = new Set<number>()
let unmounted = false

function sampleUrl(name: string) {
  return withBase(`/audio/${name}.mp3`)
}

function reportError(cause: unknown) {
  if (!unmounted)
    error.value = cause instanceof Error ? cause.message : 'Playback failed'
}

// Each active display holds one frame. The audio clock determines what it shows.
function animateWhile(update: () => boolean) {
  let frame = 0
  function tick() {
    frames.delete(frame)
    if (!unmounted && update()) {
      frame = requestAnimationFrame(tick)
      frames.add(frame)
    }
  }
  tick()
}

async function playNow() {
  try {
    error.value = ''
    const click = await immediate.load(sampleUrl('click'))
    if (!unmounted)
      await click.play()
  }
  catch (cause) {
    reportError(cause)
  }
}

async function playDelayed() {
  if (countdownActive.value)
    return
  countdownActive.value = true
  countdownValue.value = 1
  try {
    error.value = ''
    const [ctx, click] = await Promise.all([getAudioContext(), delayed.load(sampleUrl('click'))])
    if (unmounted)
      return
    const target = ctx.currentTime + 1
    click.playIn(1)
    animateWhile(() => {
      countdownValue.value = Math.max(0, target - ctx.currentTime)
      countdownActive.value = countdownValue.value > 0
      return countdownActive.value
    })
  }
  catch (cause) {
    reportError(cause)
    countdownActive.value = false
  }
}

async function playSequence() {
  if (sequencePlaying.value)
    return
  sequencePlaying.value = true
  try {
    error.value = ''
    const [ctx, sounds] = await Promise.all([
      getAudioContext(),
      Promise.all(sequence.map(({ name, voice }) => voice.load(sampleUrl(name)))),
    ])
    if (unmounted)
      return
    const start = ctx.currentTime + 0.05
    await Promise.all(sounds.map((sound, i) => sound.playAt(start + i * 0.5)))
    animateWhile(() => {
      const elapsed = ctx.currentTime - start
      sequencePlaying.value = elapsed < 1.5
      timelineNotes.value = sequencePlaying.value ? Math.max(0, Math.floor(elapsed / 0.5) + 1) : 0
      return sequencePlaying.value
    })
  }
  catch (cause) {
    reportError(cause)
    sequencePlaying.value = false
  }
}

async function playChord() {
  if (chordPlaying.value)
    return
  chordPlaying.value = true
  try {
    error.value = ''
    const [ctx, voices] = await Promise.all([
      getAudioContext(),
      Promise.all(chord.map(({ frequency, voice }) => voice.load({ frequency, type: 'triangle', gain: 0.2 }))),
    ])
    if (unmounted)
      return
    const start = ctx.currentTime + 0.05
    const end = start + 1
    await Promise.all(voices.map(async (voice) => {
      await voice.playAt(start)
      await voice.stopAt(end)
    }))
    animateWhile(() => {
      chordPlaying.value = ctx.currentTime < end
      return chordPlaying.value
    })
  }
  catch (cause) {
    reportError(cause)
    chordPlaying.value = false
  }
}

onUnmounted(() => {
  unmounted = true
  frames.forEach(id => cancelAnimationFrame(id))
  immediate.reset()
  delayed.reset()
  for (const { voice } of [...sequence, ...chord])
    voice.reset()
})
</script>

<template>
  <DemoFrame
    class="timing-demo"
    :error="error"
    takeaway="Why audio scheduling needs the audio clock."
  >
    <!-- Section 1: Play Now -->
    <section class="demo-section">
      <h3>1. Play Now</h3>
      <p>Immediate playback with <code>play()</code></p>
      <TriggerPad label="Play Click" :disabled="immediate.loading.value" @trigger="playNow" />
    </section>

    <hr class="section-divider">

    <!-- Section 2: Play In 1 Second -->
    <section class="demo-section">
      <h3>2. Play In 1 Second</h3>
      <p>Delayed playback with <code>playIn(seconds)</code></p>
      <TriggerPad label="Play in 1 Second" :disabled="countdownActive" :active="countdownActive" @trigger="playDelayed" />
      <div v-if="countdownActive" class="countdown">
        <SegmentDisplay :value="`${countdownValue.toFixed(2)}s`" caption="until playback" size="lg" timer />
        <div class="countdown-bar">
          <div class="countdown-progress" :style="{ width: `${countdownValue * 100}%` }" />
        </div>
      </div>
    </section>

    <hr class="section-divider">

    <!-- Section 3: Play 3 Notes -->
    <section class="demo-section">
      <h3>3. Schedule 3 Notes</h3>
      <p>Precise timing with <code>playAt(audioContext.currentTime + offset)</code></p>
      <TriggerPad label="Play Sequence" :disabled="sequencePlaying" :active="sequencePlaying" @trigger="playSequence" />
      <div class="timeline">
        <span class="timeline-caption">audio clock (locked)</span>
        <div class="timeline-row">
          <div
            v-for="step in sequence.length"
            :key="step"
            class="timeline-marker"
            :class="{ active: step <= timelineNotes }"
          >
            <div class="marker-circle" />
            <div class="marker-label">
              {{ (step - 1) * 0.5 }}s
            </div>
          </div>
        </div>
      </div>
    </section>

    <hr class="section-divider">

    <!-- Section 4: Play a Chord -->
    <section class="demo-section">
      <h3>4. Perfect Sync</h3>
      <p>Multiple sounds starting at exact same time with <code>playAt()</code></p>
      <TriggerPad label="Play C Major Chord" :disabled="chordPlaying" :active="chordPlaying" @trigger="playChord" />
      <div v-if="chordPlaying" class="chord-visual">
        <div class="note-indicator">
          C
        </div>
        <div class="note-indicator">
          E
        </div>
        <div class="note-indicator">
          G
        </div>
      </div>
    </section>
  </DemoFrame>
</template>

<style scoped>
.demo-section {
  margin: 1rem 0;
}

.demo-section h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1.1rem;
  color: var(--ewa-text);
}

.demo-section p {
  margin: 0 0 1rem 0;
  color: var(--ewa-text-2);
  font-size: 0.95rem;
}

.demo-section p code {
  background: var(--ewa-well);
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
  font-size: 0.9em;
}

.section-divider {
  border: none;
  border-top: 1px solid var(--ewa-line);
  margin: 1.5rem 0;
}

/* Countdown visual */
.countdown {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

.countdown-bar {
  width: 100%;
  height: 8px;
  background: var(--ewa-well);
  border-radius: 4px;
  overflow: hidden;
}

.countdown-progress {
  height: 100%;
  background: var(--ewa-accent);
  transition: width 0.05s linear;
}

/* Timeline visual */
.timeline {
  margin-top: 1rem;
  padding: 1rem;
  background: var(--ewa-well);
  border-radius: 6px;
}

.timeline-caption {
  display: block;
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ewa-text-3);
  margin-bottom: 0.75rem;
}

.timeline-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
}

.timeline-row::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--ewa-line);
  z-index: 0;
}

.timeline-marker {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  z-index: 1;
}

.marker-circle {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid var(--ewa-line);
  background: var(--ewa-panel);
  transition: all 0.3s;
}

.timeline-marker.active .marker-circle {
  background: var(--ewa-accent);
  border-color: var(--ewa-accent);
  box-shadow: 0 0 10px var(--ewa-accent);
}

.marker-label {
  font-size: 0.85rem;
  color: var(--ewa-text-2);
  font-weight: 600;
}

/* Chord visual */
.chord-visual {
  display: flex;
  gap: 1rem;
  margin-top: 1rem;
  justify-content: center;
}

.note-indicator {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--ewa-accent);
  color: var(--ewa-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  font-weight: 700;
  animation: pulse 1s ease-in-out;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.1); opacity: 0.8; }
}
</style>
