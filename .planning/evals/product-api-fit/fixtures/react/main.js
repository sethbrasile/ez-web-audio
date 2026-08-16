import { createElement, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { useAudioContext, useCleanup } from '@ez-web-audio/react'
import { createAnalyzer, createSound, createTrack, muteAll, setGlobalVolume } from 'ez-web-audio'
import { makeWavBlob, mountJourney } from '../shared/journey.js'

function Journey() {
  const mount = useRef(null); const resources = useRef([]); const visibility = useRef(null); const muted = useRef(false)
  const { init } = useAudioContext(); const { register, disposeAll } = useCleanup()
  useEffect(() => {
    const intent = async () => { await init(); if (!resources.current.length) { resources.current.push(register(await createTrack(makeWavBlob(30, 110)))); for (const frequency of [440, 554, 659]) resources.current.push(register(await createSound(makeWavBlob(1, frequency)))) } resources.current[0].play(); visibility.current = () => { if (document.visibilityState === 'visible') resources.current[0].resume?.() }; document.addEventListener('visibilitychange', visibility.current) }
    mountJourney({ label: 'EZ Web Audio — React public consumer', intent, overlap: async () => { await intent(); resources.current.slice(1).forEach(sound => sound.play()) }, mute: () => { muted.current = !muted.current; muteAll(muted.current) }, volume: value => setGlobalVolume(value), graduate: async () => { await intent(); resources.current[1].setAnalyzer(await createAnalyzer({ fftSize: 32 })) }, cleanup: () => { document.removeEventListener('visibilitychange', visibility.current); disposeAll() } }, mount.current)
  }, [init, register, disposeAll])
  return createElement('div', { ref: mount })
}
createRoot(document.querySelector('#app')).render(createElement(Journey))
