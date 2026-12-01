<script setup lang="ts">
import type { GrooveboxState } from '../audio/groovebox/state'
import { withBase } from 'vitepress'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { stateFromLocation, stateToHash } from '../audio/groovebox/codec'
import { PRESETS } from '../audio/groovebox/presets'
import { ARP_PATTERNS, BASS_NOTES, BASS_WAVES, LEAD_ROOTS, validateState } from '../audio/groovebox/state'
import { useGroovebox } from '../audio/groovebox/use-groovebox'
import GrooveboxGrid from './GrooveboxGrid.vue'
import Knob from './kit/Knob.vue'
import ParameterSlider from './kit/ParameterSlider.vue'
import PlayButton from './kit/PlayButton.vue'
import PresetSelector from './kit/PresetSelector.vue'
import SegmentDisplay from './kit/SegmentDisplay.vue'
import WaveformSelector from './kit/WaveformSelector.vue'

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
const names = Object.keys(PRESETS) as (keyof typeof PRESETS)[]
const state = ref<GrooveboxState>(validateState(PRESETS.House))
const { playing, currentStep, loading, start, stop } = useGroovebox(state)
const selectedPreset = ref('House')
const shared = ref<GrooveboxState | null>(null)
const presets = computed(() => shared.value ? [...names, 'Shared'] : names)
const displayStep = computed(() => playing.value ? currentStep.value : -1)
const position = computed(() => {
  const step = Math.max(0, displayStep.value)
  return `${1 + Math.floor(step / 16)} · ${1 + Math.floor(step % 16 / 4)} · ${1 + step % 4}`
})
const bassPen = ref(Math.max(0, BASS_NOTES.indexOf('C2')))
const rootIndex = computed(() => LEAD_ROOTS.indexOf(state.value.lead.root))
const playError = ref('')
const shareStatus = ref('')
const link = computed(() => withBase('/examples/groovebox.html') + stateToHash(state.value))
let feedbackTimer: ReturnType<typeof setTimeout> | undefined

function hydratePattern(): void {
  const pattern = stateFromLocation(window.location.hash)
  if (!pattern || props.compact)
    return
  shared.value = pattern
  state.value = validateState(pattern)
  selectedPreset.value = 'Shared'
}

onMounted(() => {
  hydratePattern()
  window.addEventListener('hashchange', hydratePattern)
})
onUnmounted(() => {
  clearTimeout(feedbackTimer)
  window.removeEventListener('hashchange', hydratePattern)
})

function applyPreset(name: string): void {
  const source = name === 'Shared' ? shared.value : PRESETS[name as keyof typeof PRESETS]
  if (source) {
    state.value = validateState(source)
    selectedPreset.value = name
  }
}

async function togglePlayback(): Promise<void> {
  playError.value = ''
  if (playing.value) {
    stop()
    return
  }
  try {
    await start()
  }
  catch (error) {
    playError.value = error instanceof Error ? error.message : 'Audio could not start.'
  }
}

async function share(): Promise<void> {
  const url = new URL(window.location.href)
  url.hash = stateToHash(state.value)
  window.history.replaceState(window.history.state, '', url)
  clearTimeout(feedbackTimer)
  try {
    await navigator.clipboard.writeText(url.href)
    shareStatus.value = 'Link copied'
  }
  catch {
    shareStatus.value = 'Copy the link from your address bar.'
  }
  feedbackTimer = setTimeout(() => { shareStatus.value = '' }, 3500)
}

const waves = [...BASS_WAVES]
function setWave(value: string): void {
  const wave = waves.find(w => w === value)
  if (wave)
    state.value.bassWave = wave
}
const percent = (value: number) => `${Math.round(value * 100)}%`
</script>

<template>
  <section class="groovebox" :class="{ compact }" aria-label="Groovebox" :data-current-step="displayStep">
    <div class="transport strip">
      <PlayButton :playing="playing" :loading="loading" @click="togglePlayback" />
      <template v-if="compact">
        <div class="hero-title">
          <strong>Groovebox</strong>
          <span>Tap the grid · make a beat</span>
        </div>
        <PresetSelector :options="presets" :model-value="selectedPreset" @update:model-value="applyPreset" />
      </template>
      <template v-else>
        <SegmentDisplay :value="position" caption="Bar · Beat · Step" timer />
        <ParameterSlider id="groovebox-tempo" v-model="state.bpm" label="Tempo" :min="60" :max="180" :format="v => `${v} BPM`" />
        <ParameterSlider id="groovebox-swing" v-model="state.swing" label="Swing" :format="v => `${v}%`" />
      </template>
    </div>
    <p v-if="playError" class="play-error" role="alert">
      {{ playError }}
    </p>
    <div v-if="!compact" class="bank strip">
      <span class="param-label">Preset</span>
      <PresetSelector :options="presets" :model-value="selectedPreset" @update:model-value="applyPreset" />
      <button class="share" type="button" aria-label="Share" @click="share">
        Share
      </button>
      <span class="share-status" role="status">{{ shareStatus }}</span>
    </div>
    <div class="patterns">
      <GrooveboxGrid v-model="state" :compact="compact" :current-step="displayStep" :bass-note="BASS_NOTES[bassPen]" />
      <div v-if="compact" class="hero-link">
        <a :href="link">Open full groovebox <span aria-hidden="true">→</span></a>
      </div>
      <template v-else>
        <div class="editor">
          <span class="param-label">Bass note</span>
          <div class="pitch" role="group" aria-label="Bass note to draw">
            <button type="button" aria-label="Lower bass note" :disabled="bassPen === 0" @click="bassPen--">
              −
            </button>
            <output>{{ BASS_NOTES[bassPen] }}</output>
            <button type="button" aria-label="Raise bass note" :disabled="bassPen === BASS_NOTES.length - 1" @click="bassPen++">
              +
            </button>
          </div>
          <span class="param-label">Wave</span>
          <WaveformSelector label="Bass waveform" :model-value="state.bassWave" :waves="waves" small @update:model-value="setWave" />
        </div>
        <div class="editor">
          <span class="param-label">Lead arp</span>
          <button type="button" aria-label="Lead arpeggiator" :aria-pressed="state.lead.on" @click="state.lead.on = !state.lead.on">
            {{ state.lead.on ? 'On' : 'Off' }}
          </button>
          <PresetSelector v-model="state.lead.patternId" label="Arpeggio pattern" :options="[...ARP_PATTERNS]" />
          <div class="pitch" role="group" aria-label="Lead root">
            <span class="param-label">Root</span>
            <button type="button" aria-label="Lower lead root" :disabled="rootIndex <= 0" @click="state.lead.root = LEAD_ROOTS[rootIndex - 1]">
              −
            </button>
            <output>{{ state.lead.root }}</output>
            <button type="button" aria-label="Raise lead root" :disabled="rootIndex >= LEAD_ROOTS.length - 1" @click="state.lead.root = LEAD_ROOTS[rootIndex + 1]">
              +
            </button>
          </div>
        </div>
      </template>
    </div>
    <div v-if="!compact" class="fx">
      <div class="param-label">
        Master FX
      </div>
      <div class="fx-rack">
        <div class="fx-bank" role="group" aria-label="Delay">
          <span class="bank-label">Delay</span>
          <Knob v-model="state.fx.delay.time" label="Time" :min="0.01" :max="1" :step="0.01" :size="56" :format="v => `${v.toFixed(2)}s`" />
          <Knob v-model="state.fx.delay.feedback" label="Feedback" :max="0.9" :step="0.01" :size="56" :format="percent" />
          <Knob v-model="state.fx.delay.send" label="Delay send" :max="1" :step="0.01" :size="56" :format="percent" />
        </div>
        <div class="fx-bank" role="group" aria-label="Reverb">
          <span class="bank-label">Reverb</span>
          <Knob v-model="state.fx.reverb.send" label="Reverb send" :max="1" :step="0.01" :size="56" :format="percent" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.groovebox {
  --ewa-well: var(--vp-c-bg-alt);
  overflow: hidden;
  max-width: 100%;
  margin-block: 24px;
  border: 1px solid var(--ewa-line);
  border-radius: 18px;
  background: var(--ewa-panel);
  color: var(--ewa-text);
  font: 500 14px/1.4 var(--vp-font-family-base);
  box-shadow: var(--ewa-shadow);
}
.strip, .editor, .fx-rack, .fx-bank, .pitch {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.strip { padding: 12px 16px; border-bottom: 1px solid var(--ewa-line); }
.transport { gap: 14px; background: linear-gradient(var(--ewa-well), var(--ewa-panel)); }
.transport :deep(.ewa-slider) { flex: 1 1 125px; }
.transport :deep(.ewa-segment__caption) { color: var(--ewa-text-2); }
.transport :deep(.ewa-slider__row) { min-height: 44px; }
.groovebox :deep(.ewa-slider__input) { min-height: 44px; }
.groovebox :deep(.ewa-preset-selector__option),
.groovebox :deep(.ewa-waveform-selector__option) { min-width: 44px; min-height: 44px; }
.groovebox :deep(.ewa-preset-selector__option--selected) {
  background: var(--ewa-accent-ink);
}
.groovebox :deep(.ewa-segment__value) { white-space: nowrap; }
.editor button, .share {
  padding: 0 12px;
  min-width: 44px;
  min-height: 44px;
  border: 1px solid var(--ewa-line-2);
  border-radius: 8px;
  background: var(--ewa-bg);
  font-weight: 600;
}
.editor button:disabled { opacity: 0.45; }
.editor button[aria-pressed="true"] { background: var(--ewa-accent-soft); border-color: var(--ewa-accent); }
.share { margin-left: auto; }
.share-status:empty { display: none; }
.share-status { color: var(--ewa-text-2); font-size: 12px; }
.param-label, .bank-label {
  color: var(--ewa-text-2);
  font: 600 11px/1.3 var(--vp-font-family-mono);
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
.patterns, .fx { padding: 16px; }
.editor, .fx { background: var(--ewa-well); }
.editor { margin-top: 10px; padding: 8px 12px; border-radius: 10px; }
.pitch { flex-wrap: nowrap; gap: 4px; }
.pitch output { min-width: 30px; text-align: center; font-family: var(--vp-font-family-mono); }
.fx { border-top: 1px solid var(--ewa-line); }
.fx-rack { margin-top: 12px; gap: 16px; align-items: stretch; }
.fx-bank { gap: 12px; align-items: flex-start; }
.bank-label { align-self: center; writing-mode: vertical-rl; transform: rotate(180deg); }
.fx-bank + .fx-bank { padding-inline-start: 12px; border-inline-start: 1px solid var(--ewa-line-2); }
.hero-title { flex: 1; min-width: 130px; display: grid; gap: 3px; }
.hero-title strong { font-size: 16px; }
.hero-title span, .hero-link { font-size: 13px; }
.hero-title span { color: var(--ewa-text-2); }
.hero-link { display: flex; justify-content: flex-end; margin-top: 8px; }
.hero-link a { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; color: var(--ewa-accent-ink); font-weight: 650; }
.play-error { margin: 0; padding: 8px 16px; color: var(--ewa-danger); }
button:focus-visible, a:focus-visible { outline: 2px solid var(--ewa-accent-ink); outline-offset: 2px; }
@media (max-width: 480px) {
  .strip, .patterns, .fx { padding: 10px; }
  .editor { padding: 8px; }
  .bank { gap: 6px; }
}
</style>
