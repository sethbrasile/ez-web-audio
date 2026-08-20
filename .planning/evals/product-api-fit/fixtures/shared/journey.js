export function makeWavBlob(seconds = 1, frequency = 440) {
  const rate = 8000
  const frames = rate * seconds
  const bytes = new ArrayBuffer(44 + frames * 2)
  const view = new DataView(bytes)
  const write = (offset, value, width) => width === 2 ? view.setUint16(offset, value, true) : view.setUint32(offset, value, true)
  view.setUint32(0, 0x46464952, true); write(4, 36 + frames * 2, 4); view.setUint32(8, 0x45564157, true)
  view.setUint32(12, 0x20746d66, true); write(16, 16, 4); write(20, 1, 2); write(22, 1, 2); write(24, rate, 4)
  write(28, rate * 2, 4); write(32, 2, 2); write(34, 16, 2); view.setUint32(36, 0x61746164, true); write(40, frames * 2, 4)
  for (let i = 0; i < frames; i++) view.setInt16(44 + i * 2, Math.sin((i / rate) * frequency * Math.PI * 2) * 4095, true)
  return new Blob([bytes], { type: 'audio/wav' })
}

export function mountJourney(adapter, target = document.body) {
  let state = { intent: 'waiting', overlaps: 0, global: 'waiting', graduation: 'waiting', cleanup: 'waiting', recovery: 'waiting' }
  target.innerHTML = `<main><h1>${adapter.label}</h1>
    <button data-testid="audio-intent">Play ambient cue</button>
    <button data-testid="overlap">Trigger three UI cues</button>
    <button data-testid="mute">Toggle mute</button>
    <label>Volume <input data-testid="volume" type="range" min="0" max="1" step="0.05" value="1"></label>
    <button data-testid="graduate">Attach analyzer/effect</button>
    <button data-testid="leave-route">Leave audio route</button>
    <output data-testid="journey-state"></output></main>`
  const output = target.querySelector('[data-testid="journey-state"]')
  const render = () => { output.textContent = `intent: ${state.intent}; overlaps: ${state.overlaps}; global: ${state.global}; graduation: ${state.graduation}; cleanup: ${state.cleanup}; recovery: ${state.recovery}` }
  const run = async (work, update) => {
    try { await work(); Object.assign(state, update); render() }
    catch (error) { state.intent = `error (${error instanceof Error ? error.message : String(error)})`; render(); throw error }
  }
  target.querySelector('[data-testid="audio-intent"]').addEventListener('click', () => run(adapter.intent, { intent: 'handled', recovery: 'listener-installed' }))
  target.querySelector('[data-testid="overlap"]').addEventListener('click', () => run(adapter.overlap, { overlaps: 3 }))
  // A headless state transition proves only that the global-control call ran.
  // Audible current/future coverage belongs to the companion listening UAT.
  target.querySelector('[data-testid="mute"]').addEventListener('click', () => run(adapter.mute, { global: 'invoked' }))
  target.querySelector('[data-testid="volume"]').addEventListener('input', event => run(() => adapter.volume(Number(event.target.value)), { global: 'invoked' }))
  target.querySelector('[data-testid="graduate"]').addEventListener('click', () => run(adapter.graduate, { graduation: 'resource-preserved' }))
  target.querySelector('[data-testid="leave-route"]').addEventListener('click', () => run(adapter.cleanup, { cleanup: 'complete' }))
  render()
}
