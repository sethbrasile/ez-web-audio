import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    timingProbe: {
      clock: AudioContext | null
      samples: { when: number, submitted: number }[]
      oscillators: number[]
      stops: number[]
      decodes: number
    }
  }
}

async function holdClickSample(page: Page): Promise<() => void> {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/audio/click.mp3', async (route) => {
    await gate
    await route.continue()
  })
  return release
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const probe: Window['timingProbe'] = { clock: null, samples: [], oscillators: [], stops: [], decodes: 0 }
    window.timingProbe = probe
    const createGain = AudioContext.prototype.createGain
    AudioContext.prototype.createGain = function () {
      probe.clock = this
      return createGain.call(this)
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = function (...args) {
      return decode.apply(this, args).then((buffer) => {
        probe.decodes++
        return buffer
      })
    }
    const sampleStart = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when = 0, ...args) {
      if (this.buffer && this.buffer.duration > 0.05)
        probe.samples.push({ when, submitted: this.context.currentTime })
      return sampleStart.call(this, when, ...args)
    }
    const oscillatorStart = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when = 0) {
      probe.oscillators.push(when)
      return oscillatorStart.call(this, when)
    }
    const oscillatorStop = OscillatorNode.prototype.stop
    OscillatorNode.prototype.stop = function (when = 0) {
      probe.stops.push(when)
      return oscillatorStop.call(this, when)
    }
  })
})

test('a cold sequence preserves both half-second intervals and reuses decoded voices on replay', async ({ page }) => {
  const release = await holdClickSample(page)
  await page.goto('examples/timing')
  const sequence = page.getByRole('button', { name: 'Play Sequence' })
  const request = page.waitForRequest('**/audio/click.mp3')
  await sequence.click()
  await request
  // Keep the sample unavailable past the last intended note, using the running audio clock.
  const readyAt = await page.evaluate(() => window.timingProbe.clock!.currentTime + 1.1)
  await page.waitForFunction(t => window.timingProbe.clock!.currentTime >= t, readyAt)
  release()

  await expect.poll(() => page.evaluate(() => window.timingProbe.samples.length)).toBe(3)
  const { samples, decodes } = await page.evaluate(() => ({
    samples: window.timingProbe.samples,
    decodes: window.timingProbe.decodes,
  }))
  const onsets = samples.map(({ when, submitted }) => Math.max(when, submitted))
  expect(onsets[1] - onsets[0]).toBeCloseTo(0.5, 1)
  expect(onsets[2] - onsets[1]).toBeCloseTo(0.5, 1)
  await expect(sequence).toBeEnabled()
  await sequence.click()
  await expect.poll(() => page.evaluate(() => window.timingProbe.samples.length)).toBe(6)
  expect(await page.evaluate(() => window.timingProbe.decodes)).toBe(decodes)
})

test('all chord voices receive a common start and a scheduled one-second stop', async ({ page }) => {
  await page.goto('examples/timing')
  const chord = page.getByRole('button', { name: 'Play C Major Chord' })
  await chord.click()
  await expect.poll(() => page.evaluate(() => window.timingProbe.oscillators.length)).toBe(3)
  const { starts, stops } = await page.evaluate(() => ({
    starts: window.timingProbe.oscillators,
    stops: window.timingProbe.stops.filter(when => when > 0),
  }))
  expect(new Set(starts).size).toBe(1)
  expect(stops).toHaveLength(3)
  for (const stop of stops)
    expect(stop - starts[0]).toBeCloseTo(1, 1)
  await expect(chord).toBeEnabled()
})

test('leaving while a sample loads discards the pending sequence', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  const release = await holdClickSample(page)
  await page.goto('examples/timing')
  const request = page.waitForRequest('**/audio/click.mp3')
  await page.getByRole('button', { name: 'Play Sequence' }).click()
  await request
  await page.locator('.vp-doc').getByRole('link', { name: 'Drum Machine', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Play Sequence' })).toHaveCount(0)
  release()
  await expect.poll(() => page.evaluate(() => window.timingProbe.decodes)).toBe(3)
  // Let the completed decodes reach the Vue handlers after unmount.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
  expect(await page.evaluate(() => window.timingProbe.samples)).toHaveLength(0)
  expect(errors).toEqual([])
})
