import { expect, test } from '@playwright/test'
import { sampleMaxPeak } from './audio-meter'

test('ambient release fades, restarts cleanly and frees every started oscillator', async ({ page }) => {
  await page.addInitScript(() => {
    const live = new Set<OscillatorNode>()
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (time?: number): void {
      start.call(this, time)
      live.add(this)
      this.addEventListener('ended', () => live.delete(this), { once: true })
    }
    Object.defineProperty(window, '__ambientVoices', { get: () => live.size })
  })
  await page.goto('examples/ambient-generator')
  const start = page.getByRole('button', { name: 'Start ambient playback' })
  const stop = page.getByRole('button', { name: 'Stop ambient playback' })
  await start.click()
  await expect.poll(() => sampleMaxPeak(page, 200)).toBeGreaterThan(0.05)

  // Both events occur before the release timer fires, even under CI load.
  await stop.evaluate(async (button) => {
    if (!(button instanceof HTMLButtonElement))
      throw new Error('Expected the ambient playback button')
    button.click()
    await Promise.resolve()
    button.click()
  })
  await expect(stop).toBeVisible()
  await expect.poll(() => sampleMaxPeak(page, 200)).toBeGreaterThan(0.05)

  // Observe signal and the native release envelopes in audio-clock time.
  // The analyser has a rolling window, so silence alone cannot prove a fade.
  const ramps = await stop.evaluate((button) => {
    if (!(button instanceof HTMLButtonElement))
      throw new Error('Expected the ambient playback button')
    const durations: number[] = []
    const oldRamp = AudioParam.prototype.linearRampToValueAtTime
    const oldSet = AudioParam.prototype.setValueAtTime
    const starts = new Map<AudioParam, number>()
    AudioParam.prototype.setValueAtTime = function (value, time): AudioParam {
      starts.set(this, time)
      return oldSet.call(this, value, time)
    }
    AudioParam.prototype.linearRampToValueAtTime = function (value, time): AudioParam {
      const from = starts.get(this)
      if (value === 0 && from !== undefined)
        durations.push(time - from)
      return oldRamp.call(this, value, time)
    }
    try {
      button.click()
      return durations
    }
    finally {
      AudioParam.prototype.linearRampToValueAtTime = oldRamp
      AudioParam.prototype.setValueAtTime = oldSet
    }
  })
  expect(ramps.filter(seconds => seconds >= 0.1 && seconds <= 0.15)).toHaveLength(3)
  await expect.poll(() => sampleMaxPeak(page, 200)).toBeLessThan(0.005)
  await expect.poll(() => page.evaluate(() => Reflect.get(window, '__ambientVoices'))).toBe(0)
})
