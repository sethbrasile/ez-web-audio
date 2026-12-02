<script setup lang="ts">
import { useCleanup, useEnsureLoaded, useSampler } from '@ez-web-audio/vue'
import { onUnmounted, ref } from 'vue'
import DemoFrame from './kit/DemoFrame.vue'
import TriggerPad from './kit/TriggerPad.vue'

const lastPlayed = ref('')
const playCount = ref({
  kick: 1,
  snare: 1,
  hihat: 1,
})

// UI-reset timeout, captured so onUnmounted can clear it.
let lastPlayedTimeout: ReturnType<typeof setTimeout> | null = null

const cleanup = useCleanup()
const samplers = {
  kick: useSampler(),
  snare: useSampler(),
  hihat: useSampler(),
}

const pads = [
  { name: 'kick', label: 'Kick', color: 'var(--ewa-kick)' },
  { name: 'snare', label: 'Snare', color: 'var(--ewa-snare)' },
  { name: 'hihat', label: 'Hi-hat', color: 'var(--ewa-hat)' },
] as const

const { loading, error, ensureLoaded } = useEnsureLoaded(async () => {
  await Promise.all(pads.map(async ({ name }) => {
    const urls = [1, 2, 3].map(i => `/ez-web-audio/audio/drum-samples/${name}${i}.wav`)
    const sampler = await samplers[name].load(urls)
    sampler.getSounds().forEach(cleanup.register)
  }))
}, 'Failed to load drum samples')

async function playPad(padName: keyof typeof samplers) {
  if (!(await ensureLoaded()))
    return

  try {
    const sampler = samplers[padName].instance.value
    if (!sampler)
      return
    sampler.play()
    playCount.value[padName] = (playCount.value[padName] % 3) + 1

    // Visual feedback
    lastPlayed.value = padName
    if (lastPlayedTimeout)
      clearTimeout(lastPlayedTimeout)
    lastPlayedTimeout = setTimeout(() => {
      if (lastPlayed.value === padName) {
        lastPlayed.value = ''
      }
      lastPlayedTimeout = null
    }, 100)
  }
  catch (e) {
    error.value = e instanceof Error ? e.message : 'Failed to play sound'
  }
}

onUnmounted(() => {
  if (lastPlayedTimeout)
    clearTimeout(lastPlayedTimeout)
})
</script>

<template>
  <DemoFrame class="sampled-drum-kit" :error="error" takeaway="Tap pads, hear samples instantly.">
    <div class="pads">
      <TriggerPad
        v-for="pad in pads"
        :key="pad.name"
        :label="pad.label"
        :sublabel="`Sample ${playCount[pad.name]}/3`"
        :color="pad.color"
        :disabled="loading"
        :active="lastPlayed === pad.name"
        @trigger="playPad(pad.name)"
      />
    </div>

    <p class="info-text">
      Each pad cycles through 3 sample variations (round-robin)
    </p>
  </DemoFrame>
</template>

<style scoped>
.pads {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

.pads :deep(.ewa-trigger-pad) {
  min-width: 72px;
  min-height: 64px;
  padding: 0 8px;
}

.info-text {
  text-align: center;
  color: var(--ewa-text-2);
  font-size: 0.9rem;
  margin: 16px 0 0;
}
</style>
