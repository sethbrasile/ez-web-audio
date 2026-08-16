import * as Tone from 'tone'
import { mountJourney } from '../shared/journey.js'

const active = []; let muted = false; let visibility
const cue = frequency => { const oscillator = new Tone.Oscillator(frequency, 'sine').toDestination(); oscillator.start(); oscillator.stop('+0.15'); active.push(oscillator) }
const intent = async () => { await Tone.start(); cue(110); visibility = () => { if (document.visibilityState === 'visible') Tone.start() }; document.addEventListener('visibilitychange', visibility) }
mountJourney({ label: 'Tone scoped musical consumer', intent, overlap: async () => { await intent(); [440, 554, 659].forEach(cue) }, mute: () => { muted = !muted; Tone.getDestination().mute = muted }, volume: value => { Tone.getDestination().volume.value = Tone.gainToDb(value) }, graduate: () => { const analyzer = new Tone.Analyser('fft', 32); Tone.getDestination().connect(analyzer) }, cleanup: () => { document.removeEventListener('visibilitychange', visibility); active.forEach(node => node.dispose()); active.length = 0 } }, document.querySelector('#app'))
