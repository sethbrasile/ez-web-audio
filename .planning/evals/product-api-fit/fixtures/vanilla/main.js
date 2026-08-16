import { createAnalyzer, createSound, createTrack, initAudio, muteAll, setGlobalVolume } from 'ez-web-audio'
import { makeWavBlob, mountJourney } from '../shared/journey.js'

const resources = []
let muted = false
let visibilityHandler
const ensureIntent = async () => {
  await initAudio()
  if (!resources.length) {
    // 30-second generated WAV deliberately exercises the public full-decode Track path; it is not streaming.
    const longForm = await createTrack(makeWavBlob(30, 110))
    resources.push(longForm)
    for (const frequency of [440, 554, 659]) resources.push(await createSound(makeWavBlob(1, frequency)))
  }
  resources[0].play()
  visibilityHandler = () => { if (document.visibilityState === 'visible') resources[0].resume?.() }
  document.addEventListener('visibilitychange', visibilityHandler)
}

mountJourney({
  label: 'EZ Web Audio — vanilla public consumer',
  intent: ensureIntent,
  overlap: async () => { await ensureIntent(); resources.slice(1).forEach(sound => sound.play()) },
  mute: () => { muted = !muted; muteAll(muted) },
  volume: value => setGlobalVolume(value),
  graduate: async () => { await ensureIntent(); resources[1].setAnalyzer(await createAnalyzer({ fftSize: 32 })) },
  cleanup: () => { document.removeEventListener('visibilitychange', visibilityHandler); resources.forEach(resource => resource.dispose()) },
}, document.querySelector('#app'))
