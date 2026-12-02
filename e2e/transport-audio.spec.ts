import { expect, test } from '@playwright/test'
import { sampleMaxPeak } from './audio-meter'

declare global {
  interface Window {
    transportAudio: {
      hits: number[]
      notes: number
      endedNotes: number
      noteLifetimes: number[]
      stopOnNextHit: boolean
      stopped: boolean
    }
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const probe: Window['transportAudio'] = { hits: [], notes: 0, endedNotes: 0, noteLifetimes: [], stopOnNextHit: false, stopped: false }
    window.transportAudio = probe
    const startBuffer = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when = 0, ...args) {
      const result = startBuffer.call(this, when, ...args)
      if (this.buffer && this.buffer.duration > 0.05) {
        probe.hits.push(when)
        if (probe.stopOnNextHit && when - this.context.currentTime > 0.03) {
          probe.stopOnNextHit = false
          queueMicrotask(() => {
            document.querySelector<HTMLButtonElement>('.transport-sequencer-demo [aria-label="Stop"]')!.click()
            probe.stopped = true
          })
        }
      }
      return result
    }
    const startOsc = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when = 0) {
      const result = startOsc.call(this, when)
      probe.notes++
      const onset = Math.max(when, this.context.currentTime)
      this.addEventListener('ended', () => {
        probe.endedNotes++
        probe.noteLifetimes.push(this.context.currentTime - onset)
      }, { once: true })
      return result
    }
  })
  await page.goto('examples/transport-sequencer')
})

test('cold solo plays only the lead and each chord ends before its next attack', async ({ page }) => {
  const box = page.locator('.transport-sequencer-demo')
  await box.getByRole('button', { name: 'Solo Lead', exact: true }).click()
  await box.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => sampleMaxPeak(page, 220)).toBeGreaterThan(0.12)
  // The first chord in Rock has three oscillator voices and a 305 ms envelope.
  // On the original demo these stayed alive until they retriggered next loop.
  await page.waitForFunction(() => window.transportAudio.endedNotes >= 3)
  const { hits, noteLifetimes } = await page.evaluate(() => window.transportAudio)
  expect(hits).toEqual([])
  for (const lifetime of noteLifetimes.slice(0, 3))
    expect(lifetime).toBeLessThan(1)
  await box.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect.poll(() => sampleMaxPeak(page, 100)).toBe(0)
  await expect.poll(() => page.evaluate(() => window.transportAudio.notes - window.transportAudio.endedNotes)).toBe(0)
})

test('Shuffle swings the eighth-note hi-hats and cancels the next scheduled hit on Stop', async ({ page }) => {
  const box = page.locator('.transport-sequencer-demo')
  await box.getByRole('button', { name: 'Load preset: Shuffle' }).click()
  await box.getByRole('button', { name: 'Solo Hi-hat' }).click()
  const swing = box.getByRole('slider', { name: 'Swing', exact: true })
  await swing.press('Home')
  await box.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(() => window.transportAudio.hits.length >= 5)
  const straight = await page.evaluate(() => window.transportAudio.hits.slice(-4))
  for (let i = 1; i < straight.length; i++)
    expect(straight[i] - straight[i - 1]).toBeCloseTo(0.3125, 2)

  await swing.press('End')
  const seen = await page.evaluate(() => window.transportAudio.hits.length)
  await page.waitForFunction(count => window.transportAudio.hits.length >= count + 5, seen)
  const swung = await page.evaluate(() => window.transportAudio.hits.slice(-4))
  const gaps = swung.slice(1).map((t, i) => t - swung[i])
  expect(Math.min(...gaps)).toBeCloseTo(0.3125 * 2 / 3, 2)
  expect(Math.max(...gaps)).toBeCloseTo(0.3125 * 4 / 3, 2)

  await page.evaluate(() => {
    window.transportAudio.stopOnNextHit = true
  })
  await page.waitForFunction(() => window.transportAudio.stopped)
  // Allow a 10 ms fade, the limiter delay and the meter's rolling window.
  await page.waitForTimeout(150)
  expect(await sampleMaxPeak(page, 300)).toBeLessThan(0.0001)
})

test('Stop during a cold sample download keeps playback canceled until the next Play', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/audio/drum-samples/kick1.wav', async (route) => {
    await gate
    await route.continue()
  })
  const box = page.locator('.transport-sequencer-demo')
  const requested = page.waitForRequest('**/audio/drum-samples/kick1.wav')
  await box.getByRole('button', { name: 'Play', exact: true }).click()
  await requested
  await box.getByRole('button', { name: 'Stop', exact: true }).click()
  const lastSample = page.waitForResponse('**/audio/drum-samples/hihat3.wav')
  release()
  await lastSample
  expect(await sampleMaxPeak(page, 750)).toBe(0)
  expect(await page.evaluate(() => window.transportAudio.notes)).toBe(0)
  await box.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => sampleMaxPeak(page, 200)).toBeGreaterThan(0.1)
})
