import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { sampleMaxPeak } from './audio-meter'

declare global {
  interface Window {
    effectsTap: AnalyserNode
    effectsFileDecoded: Promise<void>
    pluckReadout: Promise<{ attack: number, gap: number }>
  }
}

// Capture the real master output. Measuring the two windows on the audio
// rendering thread keeps their sample positions independent of animation frames.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const createAnalyser = AudioContext.prototype.createAnalyser
    AudioContext.prototype.createAnalyser = function () {
      const analyser = createAnalyser.call(this)
      window.effectsTap = analyser
      return analyser
    }
  })
})

async function firstPluck(page: Page) {
  await page.evaluate(async () => {
    const tap = window.effectsTap
    const ctx = tap.context as AudioContext
    if (!window.pluckReadout) {
      const module = new Blob([`
        class PluckProbe extends AudioWorkletProcessor {
          frame = -1
          attack = 0
          gap = 0
          process(inputs) {
            for (const sample of inputs[0][0] || []) {
              const amplitude = Math.abs(sample)
              if (this.frame < 0 && amplitude <= 0.002) continue
              this.frame++
              const seconds = this.frame / sampleRate
              if (seconds < 0.035) this.attack = Math.max(this.attack, amplitude)
              if (seconds >= 0.215 && seconds < 0.24) this.gap = Math.max(this.gap, amplitude)
              if (seconds >= 0.245) {
                this.port.postMessage({ attack: this.attack, gap: this.gap })
                return false
              }
            }
            return true
          }
        }
        registerProcessor('pluck-probe', PluckProbe)
      `], { type: 'text/javascript' })
      const url = URL.createObjectURL(module)
      try {
        await ctx.audioWorklet.addModule(url)
      }
      finally {
        URL.revokeObjectURL(url)
      }
    }
    const probe = new AudioWorkletNode(ctx, 'pluck-probe', { numberOfOutputs: 0 })
    tap.connect(probe)
    window.pluckReadout = new Promise((resolve) => {
      probe.port.onmessage = ({ data }) => {
        tap.disconnect(probe)
        probe.port.close()
        resolve(data)
      }
    })
  })
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  return page.evaluate(() => window.pluckReadout)
}

test('delay echoes the pluck after its dry envelope closes', async ({ page }) => {
  await page.goto('examples/effects-chain')
  for (const name of ['EQ', 'Compressor', 'Reverb'])
    await page.getByRole('button', { name: `Active — click to bypass ${name}`, exact: true }).click()
  const wet = await firstPluck(page)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect.poll(() => sampleMaxPeak(page, 120)).toBeLessThan(0.001)
  await page.getByRole('button', { name: 'Active — click to bypass Delay' }).click()

  const dry = await firstPluck(page)
  expect(wet.attack).toBeGreaterThan(0.01)
  expect(dry.attack).toBeGreaterThan(0.01)
  expect(dry.gap).toBeLessThan(0.001)
  expect(wet.gap).toBeGreaterThan(dry.gap + 0.01)
})

test('switches to a sustained tone and a loop, then releases the chain on stop and navigation', async ({ page }) => {
  await page.goto('examples/effects-chain')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Source: oscillator', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible()
  await expect.poll(() => sampleMaxPeak(page, 180)).toBeGreaterThan(0.02)

  await page.getByRole('button', { name: 'Source: file', exact: true }).click()
  const stop = page.getByRole('button', { name: 'Stop', exact: true })
  await expect(stop).toBeVisible()
  await expect.poll(() => sampleMaxPeak(page, 200)).toBeGreaterThan(0.02)
  await stop.click()
  await expect.poll(() => sampleMaxPeak(page, 120)).toBeLessThan(0.001)

  await page.getByRole('button', { name: 'Source: pattern', exact: true }).click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => sampleMaxPeak(page, 150)).toBeGreaterThan(0.02)
  await page.locator('.vp-doc').getByRole('link', { name: 'Audio Routing', exact: true }).click()
  await expect(page.locator('.effects-chain-demo')).toHaveCount(0)
  await expect.poll(() => sampleMaxPeak(page, 400)).toBeLessThan(0.001)
})

test('leaving during a file download discards its audio graph', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/audio/short-music.mp3', async (route) => {
    await gate
    await route.continue()
  })
  await page.goto('examples/effects-chain')
  await page.evaluate(() => {
    const decode = AudioContext.prototype.decodeAudioData
    window.effectsFileDecoded = new Promise<void>((resolve) => {
      AudioContext.prototype.decodeAudioData = async function (...args) {
        const buffer = await decode.apply(this, args)
        resolve()
        return buffer
      }
    })
  })
  const request = page.waitForRequest('**/audio/short-music.mp3')
  await page.getByRole('button', { name: 'Source: file', exact: true }).click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await request
  await page.locator('.vp-doc').getByRole('link', { name: 'Audio Routing', exact: true }).click()
  await expect(page.locator('.effects-chain-demo')).toHaveCount(0)
  release()
  await page.evaluate(async () => {
    if (!window.effectsFileDecoded)
      throw new Error('Expected a same-document route change')
    await window.effectsFileDecoded
  })
  expect(await sampleMaxPeak(page, 800)).toBeLessThan(0.001)
})
