<script setup lang="ts">
import type { DrumLane, GrooveboxState, LaneId } from '../audio/groovebox/state'
import { computed, ref } from 'vue'
import { DRUM_LANES, laneAudible, LANES, STEPS } from '../audio/groovebox/state'

const props = defineProps<{
  currentStep: number
  compact: boolean
  bassNote: string
}>()

const state = defineModel<GrooveboxState>({ required: true })
const labels: Record<LaneId, string> = {
  kick: 'Kick',
  snare: 'Snare',
  hihat: 'Hi-hat',
  clap: 'Clap',
  bass: 'Bass',
  lead: 'Lead',
}
const steps = computed(() => props.compact ? STEPS / 2 : STEPS)
// The hero shows the bar currently heard, including edits to the second bar.
const offset = computed(() => props.compact && props.currentStep >= steps.value ? steps.value : 0)
const laneIds = computed(() => props.compact ? DRUM_LANES : LANES)
const editable = computed<readonly (DrumLane | 'bass')[]>(() => props.compact ? DRUM_LANES : [...DRUM_LANES, 'bass'])
const focusLane = ref(0)
const focusColumn = ref(0)

function laneColor(lane: LaneId): string {
  return `var(--ewa-${lane === 'hihat' ? 'hat' : lane})`
}

function cellValue(lane: DrumLane | 'bass', index: number) {
  return lane === 'bass' ? state.value.bass[index] : state.value.drums[lane][index]
}

function toggle(lane: DrumLane | 'bass', index: number): void {
  if (lane === 'bass')
    state.value.bass[index] = state.value.bass[index] === props.bassNote ? null : props.bassNote
  else
    state.value.drums[lane][index] = state.value.drums[lane][index] ? 0 : 1
}

function navigate(event: KeyboardEvent, row: number, col: number): void {
  switch (event.key) {
    case 'ArrowRight': col++; break
    case 'ArrowLeft': col--; break
    case 'ArrowDown': row++; break
    case 'ArrowUp': row--; break
    case 'Home': col = 0; break
    case 'End': col = steps.value - 1; break
    default: return
  }
  event.preventDefault()
  row = Math.max(0, Math.min(row, editable.value.length - 1))
  col = Math.max(0, Math.min(col, steps.value - 1))
  const grid = (event.currentTarget as HTMLElement).closest('.steps')
  grid?.querySelector<HTMLButtonElement>(`[data-row="${row}"][data-col="${col}"]`)?.focus()
}

function focusCell(row: number, col: number): void {
  focusLane.value = row
  focusColumn.value = col
}
</script>

<template>
  <div class="matrix" :class="{ compact }">
    <div class="labels">
      <div v-if="!compact" class="ruler" />
      <div v-for="lane in laneIds" :key="lane" class="lane-label" :style="{ '--lane': laneColor(lane) }">
        <span class="swatch" />
        <span class="lane-name">{{ labels[lane] }}</span>
        <template v-if="!compact">
          <button type="button" class="lane-switch mute" :aria-label="`Mute ${labels[lane]}`" :aria-pressed="!!state.mutes[lane]" @click="state.mutes[lane] = !state.mutes[lane]">
            M
          </button>
          <button type="button" class="lane-switch solo" :aria-label="`Solo ${labels[lane]}`" :aria-pressed="!!state.solos[lane]" @click="state.solos[lane] = !state.solos[lane]">
            S
          </button>
        </template>
      </div>
    </div>
    <div class="scroll">
      <div class="steps" :style="{ '--steps': steps }">
        <div v-if="!compact" class="step-row ruler" aria-hidden="true">
          <span v-for="i in steps" :key="i" :class="{ downbeat: (i - 1) % 16 === 0 }">
            {{ (i - 1) % 4 === 0 ? `${Math.floor((i - 1) / 16) + 1}.${Math.floor(((i - 1) % 16) / 4) + 1}` : '·' }}
          </span>
        </div>
        <div
          v-for="(lane, row) in editable" :key="lane" class="step-row lane" :class="{ silent: !laneAudible(state, lane) }"
          :style="{ '--lane': laneColor(lane) }"
        >
          <button
            v-for="i in steps" :key="i" type="button" class="cell"
            :class="{ beat: (i - 1) % 4 === 0, downbeat: (i - 1) % 16 === 0, sounding: currentStep === offset + i - 1 }"
            :aria-pressed="!!cellValue(lane, offset + i - 1)"
            :aria-label="`${labels[lane]} step ${offset + i}`"
            :title="lane === 'bass' ? (state.bass[offset + i - 1] ?? 'Rest') : undefined"
            :tabindex="row === focusLane && i - 1 === focusColumn ? 0 : -1"
            :data-row="row" :data-col="i - 1"
            @focus="focusCell(row, i - 1)" @keydown="navigate($event, row, i - 1)" @click="toggle(lane, offset + i - 1)"
          >
            {{ lane === 'bass' ? state.bass[offset + i - 1] : '' }}
          </button>
        </div>
        <div v-if="!compact" class="lane">
          <div class="arp" :class="{ enabled: state.lead.on && laneAudible(state, 'lead') }">
            Arp {{ state.lead.on ? state.lead.patternId : 'off' }} · {{ state.lead.root }}
          </div>
        </div>
        <div
          v-if="currentStep >= 0" class="playhead" aria-hidden="true"
          :style="{ left: `${((currentStep - offset + 0.5) / steps) * 100}%` }"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.matrix {
  display: flex;
  gap: 8px;
  min-width: 0;
  font: 600 11px/1.2 var(--vp-font-family-mono);
}
.labels { flex: none; }
.lane-label, .lane {
  display: flex;
  align-items: center;
  height: 46px;
}
.lane-label { gap: 4px; }
.swatch { width: 8px; height: 8px; border-radius: 2px; background: var(--lane); }
.lane-name { min-width: 46px; }
.lane-switch {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid var(--ewa-line-2);
  background: var(--ewa-well);
}
.mute[aria-pressed="true"] { background: var(--ewa-danger-soft); border-color: var(--ewa-danger); }
.solo[aria-pressed="true"] { background: var(--ewa-accent-soft); border-color: var(--ewa-accent); }
.scroll { flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: thin; }
.steps { position: relative; min-width: calc(var(--steps) * 15px); }
.step-row {
  display: grid;
  grid-template-columns: repeat(var(--steps), minmax(0, 1fr));
  gap: 3px;
}
.ruler { height: 24px; align-items: center; text-align: center; color: var(--ewa-text-2); font-size: 9px; }
.ruler .downbeat { color: var(--ewa-accent-ink); }
.cell {
  position: relative;
  padding: 0;
  width: 100%;
  height: 34px;
  font: inherit;
  font-size: 9px;
  border-radius: 4px;
  border: 1px solid var(--ewa-line);
  background: var(--ewa-well);
}
.cell.beat { border-inline-start: 2px solid var(--ewa-line-2); }
.cell.downbeat { border-inline-start-color: var(--ewa-accent-ink); }
.cell[aria-pressed="true"] { background: var(--lane); color: #101016; }
.cell[aria-pressed="true"]::after {
  content: '';
  position: absolute;
  height: 2px;
  left: 25%;
  right: 25%;
  bottom: 3px;
  background: currentColor;
  opacity: 0.55;
}
.silent .cell[aria-pressed="true"] { opacity: 0.45; }
.cell.sounding { box-shadow: inset 0 0 0 2px var(--ewa-accent); }
.arp {
  width: 100%;
  padding: 9px;
  border: 1px solid var(--ewa-line);
  border-radius: 5px;
  color: var(--ewa-text-2);
}
.arp.enabled {
  color: var(--ewa-text);
  background: repeating-linear-gradient(115deg, transparent 0 8px, color-mix(in srgb, var(--ewa-lead) 18%, transparent) 8px 14px);
  border-color: var(--ewa-lead);
}
.playhead {
  position: absolute;
  inset-block: 24px 0;
  width: 2px;
  background: var(--ewa-accent);
  box-shadow: 0 0 7px var(--ewa-accent);
  pointer-events: none;
}
.compact .playhead { top: 0; }
button:focus-visible { outline: 2px solid var(--ewa-accent-ink); outline-offset: -2px; }
@media (pointer: coarse), (max-width: 600px) {
  .steps { min-width: calc(var(--steps) * 47px); }
  .cell { height: 44px; }
}
@media (max-width: 480px) {
  .matrix { gap: 4px; }
  .lane-label { gap: 2px; }
  .lane-name { min-width: 38px; font-size: 10px; }
}
</style>
