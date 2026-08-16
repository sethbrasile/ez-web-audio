import { Howl, Howler } from 'howler'
import { makeWavBlob, mountJourney } from '../shared/journey.js'

const sounds = []; let muted = false; let visibility
const create = (seconds, frequency) => new Howl({ src: [URL.createObjectURL(makeWavBlob(seconds, frequency))], html5: seconds >= 30 })
const intent = async () => { if (!sounds.length) { sounds.push(create(30, 110), create(1, 440), create(1, 554), create(1, 659)) } sounds[0].play(); visibility = () => { if (document.visibilityState === 'visible' && !sounds[0].playing()) sounds[0].play() }; document.addEventListener('visibilitychange', visibility) }
mountJourney({ label: 'Howler scoped consumer', intent, overlap: async () => { await intent(); sounds.slice(1).forEach(sound => sound.play()) }, mute: () => { muted = !muted; Howler.mute(muted) }, volume: value => Howler.volume(value), graduate: () => { const node = Howler.ctx.createAnalyser(); Howler.masterGain.disconnect(); Howler.masterGain.connect(node); node.connect(Howler.ctx.destination) }, cleanup: () => { document.removeEventListener('visibilitychange', visibility); sounds.forEach(sound => sound.unload()) } }, document.querySelector('#app'))
