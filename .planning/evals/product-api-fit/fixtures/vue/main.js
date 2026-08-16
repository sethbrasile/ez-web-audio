import { createApp, h, onMounted, ref } from 'vue'
import { useAudioContext, useCleanup } from '@ez-web-audio/vue'
import { createAnalyzer, createSound, createTrack, muteAll, setGlobalVolume } from 'ez-web-audio'
import { makeWavBlob, mountJourney } from '../shared/journey.js'

createApp({
  setup() {
    const mount = ref(null); const resources = []; let visibility; let muted = false
    const { init } = useAudioContext(); const { register, disposeAll } = useCleanup()
    onMounted(() => {
      const intent = async () => { await init(); if (!resources.length) { resources.push(register(await createTrack(makeWavBlob(30, 110)))); for (const frequency of [440, 554, 659]) resources.push(register(await createSound(makeWavBlob(1, frequency)))) } resources[0].play(); visibility = () => { if (document.visibilityState === 'visible') resources[0].resume?.() }; document.addEventListener('visibilitychange', visibility) }
      mountJourney({ label: 'EZ Web Audio — Vue public consumer', intent, overlap: async () => { await intent(); resources.slice(1).forEach(sound => sound.play()) }, mute: () => { muted = !muted; muteAll(muted) }, volume: value => setGlobalVolume(value), graduate: async () => { await intent(); resources[1].setAnalyzer(await createAnalyzer({ fftSize: 32 })) }, cleanup: () => { document.removeEventListener('visibilitychange', visibility); disposeAll() } }, mount.value)
    })
    return () => h('div', { ref: mount })
  },
}).mount('#app')
