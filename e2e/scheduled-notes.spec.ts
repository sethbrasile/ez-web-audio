import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Serve the built public ESM modules in a clean origin with no demo audio graph.
  const dist = dirname(fileURLToPath(import.meta.resolve('ez-web-audio')))
  await page.route('https://audio.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1)
    if (!file) {
      await route.fulfill({ contentType: 'text/html', body: '<title>Offline render</title>' })
      return
    }
    await route.fulfill({ path: join(dist, file), contentType: 'text/javascript' })
  })
  await page.goto('https://audio.test/')
})

test('a future oscillator attack and a timed buffer pulse render at the requested samples', async ({ page }) => {
  const levels = await page.evaluate(async () => {
    const { createOscillator, createWhiteNoise } = await import(new URL('index.js', location.href).href) as typeof import('ez-web-audio')
    const sr = 48000
    const ctx = new OfflineAudioContext(1, sr, sr)
    const tone = await createOscillator(ctx, {
      gain: 0.5,
      frequency: 500,
      envelope: { attack: 0.02, decay: 0.08, sustain: 0 },
    })
    await tone.playAt(0.25)
    await tone.stopAt(0.4)

    const sample = await createWhiteNoise(ctx)
    // A constant input exposes gain automation directly in the rendered samples.
    sample.audioBuffer.getChannelData(0).fill(1)
    sample.onPlayRamp('gain', 'linear').from(0).to(0.5).in(0.05)
    sample.onPlaySet('gain').to(0).at(0.1)
    await sample.playAt(0.5)
    const pcm = (await ctx.startRendering()).getChannelData(0)
    tone.dispose()
    sample.dispose()
    function peak(from: number, to: number): number {
      return pcm.subarray(Math.round(from * sr), Math.round(to * sr)).reduce((max, x) => Math.max(max, Math.abs(x)), 0)
    }
    return {
      before: peak(0, 0.25),
      attack: peak(0.25, 0.255),
      peak: peak(0.265, 0.28),
      decay: peak(0.34, 0.35),
      gap: peak(0.36, 0.5),
      rampStart: peak(0.5, 0.505),
      rampEnd: peak(0.55, 0.595),
      tail: peak(0.605, 0.95),
    }
  })
  expect(levels.before).toBe(0)
  expect(levels.attack).toBeGreaterThan(0)
  expect(levels.peak).toBeGreaterThan(0.3)
  expect(levels.attack).toBeLessThan(levels.peak / 2)
  expect(levels.decay).toBeLessThan(levels.peak / 4)
  expect(levels.gap).toBe(0)
  expect(levels.rampStart).toBeLessThan(0.05)
  expect(levels.rampEnd).toBeGreaterThan(0.3)
  expect(levels.tail).toBe(0)
})

test('scheduling a second note never reopens the first note during lookahead', async ({ page }) => {
  const levels = await page.evaluate(async () => {
    const { createOscillator } = await import(new URL('index.js', location.href).href) as typeof import('ez-web-audio')
    const sampleRate = 48000
    const ctx = new OfflineAudioContext(1, sampleRate, sampleRate)
    const osc = await createOscillator(ctx, { frequency: 220, gain: 0.3 })
    osc.onPlaySet('gain').to(0).at(0.1)
    await osc.playAt(0)
    const halfway = ctx.suspend(0.25)
    const rendering = ctx.startRendering()
    await halfway
    await osc.playAt(0.5)
    await ctx.resume()
    const samples = (await rendering).getChannelData(0)
    osc.dispose()
    const peak = (start: number, end: number) => samples.subarray(start * sampleRate, end * sampleRate)
      .reduce((max, value) => Math.max(max, Math.abs(value)), 0)
    return [peak(0.01, 0.09), peak(0.11, 0.49), peak(0.51, 0.55)]
  })
  expect(levels[0]).toBeGreaterThan(0.1)
  expect(levels[1]).toBe(0)
  expect(levels[2]).toBeGreaterThan(0.1)
})
