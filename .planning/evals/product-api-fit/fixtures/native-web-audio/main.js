import { mountJourney } from '../shared/journey.js'

const context = new AudioContext()
const master = context.createGain(); master.connect(context.destination)
const active = new Set()
let muted = false
let visibilityHandler
function cue(frequency) { const oscillator = context.createOscillator(); oscillator.frequency.value = frequency; oscillator.connect(master); oscillator.start(); oscillator.stop(context.currentTime + 0.15); active.add(oscillator); oscillator.onended = () => active.delete(oscillator) }
mountJourney({
  label: 'Native Web Audio baseline',
  intent: async () => { await context.resume(); cue(110); visibilityHandler = () => { if (document.visibilityState === 'visible') context.resume() }; document.addEventListener('visibilitychange', visibilityHandler) },
  overlap: () => [440, 554, 659].forEach(cue),
  mute: () => { muted = !muted; master.gain.value = muted ? 0 : 1 },
  volume: value => { master.gain.value = muted ? 0 : value },
  graduate: () => { const analyzer = context.createAnalyser(); master.disconnect(); master.connect(analyzer); analyzer.connect(context.destination) },
  cleanup: () => { document.removeEventListener('visibilitychange', visibilityHandler); active.forEach(node => node.stop()); active.clear() },
}, document.querySelector('#app'))
