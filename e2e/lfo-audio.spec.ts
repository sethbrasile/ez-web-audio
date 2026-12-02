import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    lfoOutput: AnalyserNode
  }
}

async function measureCarrier(page: Page, duration: number) {
  return page.evaluate(async (ms) => {
    const tap = window.lfoOutput
    const samples = new Float32Array(tap.fftSize)
    const pitch: number[] = []
    const levels: number[] = []
    // Let the previous control setting leave the analyser window.
    const settled = tap.context.currentTime + 2 * samples.length / tap.context.sampleRate
    while (tap.context.currentTime < settled)
      await new Promise(requestAnimationFrame)
    const end = performance.now() + ms
    do {
      tap.getFloatTimeDomainData(samples)
      let energy = 0
      const crossings: number[] = []
      for (let i = 1; i < samples.length; i++) {
        energy += samples[i] * samples[i]
        if (samples[i] < 0 && samples[i - 1] >= 0) {
          // Interpolate the crossing between samples to resolve a few cents.
          crossings.push(i - 1 + samples[i - 1] / (samples[i - 1] - samples[i]))
        }
      }
      levels.push(Math.sqrt(energy / samples.length))
      if (crossings.length > 2) {
        const period = (crossings[crossings.length - 1] - crossings[0]) / (crossings.length - 1)
        pitch.push(tap.context.sampleRate / period)
      }
      await new Promise(requestAnimationFrame)
    } while (performance.now() < end)
    const percentile = (values: number[], fraction: number) => values[Math.floor((values.length - 1) * fraction)]
    const ascending = (a: number, b: number) => a - b
    levels.sort(ascending)
    pitch.sort(ascending)
    return {
      pitchSpan: percentile(pitch, 0.95) - percentile(pitch, 0.05),
      rms: percentile(levels, 0.5),
      rmsSpan: percentile(levels, 0.95) - percentile(levels, 0.05),
    }
  }, duration)
}

test('LFO presets change the playing signal and remove the sweep when switching back', async ({ page }) => {
  await page.addInitScript(() => {
    const createAnalyser = AudioContext.prototype.createAnalyser
    AudioContext.prototype.createAnalyser = function () {
      const analyser = createAnalyser.call(this)
      window.lfoOutput = analyser
      return analyser
    }
  })
  await page.goto('examples/lfo-modulation')
  const demo = page.locator('.lfo-demo')
  const depth = demo.getByRole('slider', { name: 'Depth' })
  await demo.getByRole('button', { name: 'Fast Vibrato' }).click()
  await demo.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(demo.getByRole('button', { name: 'Stop' })).toBeVisible()
  expect((await measureCarrier(page, 1000)).pitchSpan).toBeGreaterThan(6)

  await depth.fill('0')
  const dry = await measureCarrier(page, 600)
  expect(dry.pitchSpan).toBeLessThan(1)
  expect(dry.rms).toBeGreaterThan(0.05)

  await demo.getByRole('button', { name: 'Wah Pedal' }).click()
  expect((await measureCarrier(page, 2200)).rmsSpan).toBeGreaterThan(0.006)
  await depth.fill('0')
  const filtered = await measureCarrier(page, 600)
  expect(filtered.rms).toBeLessThan(dry.rms / 2)
  await demo.getByRole('button', { name: 'Tremolo', exact: true }).click()
  const restored = await measureCarrier(page, 600)
  expect(restored.rms).toBeCloseTo(dry.rms, 2)

  await demo.getByRole('button', { name: 'Slow Tremolo' }).click()
  expect((await measureCarrier(page, 1500)).rmsSpan).toBeGreaterThan(0.1)
  await demo.getByRole('button', { name: 'Stop' }).click()
})
