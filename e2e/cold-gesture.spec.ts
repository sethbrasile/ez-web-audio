import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    coldAudio: {
      resumeCalls: number
      oscillatorStarts: number
      sampleStarts: number
      waveforms: OscillatorType[]
      release: () => void
    }
  }
}

// Hold the first unlock handshake while using the real Web Audio graph. A note
// press and release can then happen in either order relative to initialization.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    let locked = true
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const state = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state')!.get!
    const resume = AudioContext.prototype.resume
    const counters = window.coldAudio = {
      resumeCalls: 0,
      oscillatorStarts: 0,
      sampleStarts: 0,
      waveforms: [] as OscillatorType[],
      release() {
        locked = false
        release()
      },
    }
    Object.defineProperty(AudioContext.prototype, 'state', {
      configurable: true,
      get() { return locked ? 'suspended' : state.call(this) },
    })
    AudioContext.prototype.resume = async function () {
      counters.resumeCalls++
      await Promise.all([resume.call(this), gate])
    }
    const startOsc = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      counters.oscillatorStarts++
      counters.waveforms.push(this.type)
      startOsc.apply(this, args)
    }
    const startSample = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration > 0.05)
        counters.sampleStarts++
      startSample.apply(this, args)
    }
  })
})

test('the first held PolySynth note uses a waveform selected during unlock', async ({ page }) => {
  await page.goto('examples/polysynth')
  const sine = page.getByRole('radio', { name: 'sine', exact: true })
  await sine.click()
  await expect(sine).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.down('a')
  await expect.poll(() => page.evaluate(() => window.coldAudio.resumeCalls)).toBeGreaterThan(0)
  await page.getByRole('radio', { name: 'square', exact: true }).click()
  await page.evaluate(() => window.coldAudio.release())
  await expect.poll(() => page.evaluate(() => window.coldAudio.waveforms)).toEqual(['square'])
  await page.keyboard.up('a')
})

for (const path of ['synth-keyboard', 'polysynth', 'soundfont-piano', 'xy-pad']) {
  test(`${path} releases a cold press before audio becomes ready`, async ({ page }) => {
    await page.goto(`examples/${path}`)
    const pad = path === 'xy-pad'
    const input = pad ? page.getByRole('application') : page.getByRole('button', { name: 'Play C4', exact: true })
    await input.hover()
    await page.mouse.down()
    await expect.poll(() => page.evaluate(() => window.coldAudio.resumeCalls)).toBeGreaterThan(0)
    await page.mouse.up()
    await page.evaluate(() => window.coldAudio.release())

    if (path === 'soundfont-piano') {
      // A sampled note is a one-shot: a quick tap must still sound exactly once.
      await expect.poll(() => page.evaluate(() => window.coldAudio.sampleStarts)).toBe(1)
    }
    else {
      // Allow the unlocked context to process two rendering frames.
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      expect(await page.evaluate(() => window.coldAudio.oscillatorStarts)).toBe(0)
    }
    const status = pad ? page.locator('.xy-pad-demo .play-btn') : input
    await expect(status).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.ewa-demo-frame [role="alert"]')).toHaveCount(0)
  })
}
