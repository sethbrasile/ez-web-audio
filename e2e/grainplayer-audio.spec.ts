import { expect, test } from '@playwright/test'
import { sampleMaxPeak } from './audio-meter'

declare global {
  interface Window {
    grainOffsets: { offset: number, length: number }[]
  }
}

test('one-shot grain playback reaches the end, replays, and wraps only with Loop on', async ({ page }) => {
  await page.addInitScript(() => {
    window.grainOffsets = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when, offset = 0, duration) {
      if (this.buffer && duration !== undefined)
        window.grainOffsets.push({ offset, length: this.buffer.duration })
      return start.call(this, when, offset, duration)
    }
  })
  await page.goto('examples/grainplayer')
  await page.waitForLoadState('networkidle')
  const play = page.getByRole('button', { name: 'Play', exact: true })
  const stop = page.getByRole('button', { name: 'Stop', exact: true })
  const loop = page.getByRole('checkbox', { name: 'Loop' })
  await loop.uncheck()
  await play.click()
  await expect(stop).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.grainOffsets.at(-1)?.offset ?? 0)).toBeGreaterThan(0.25)
  // Change speed while playback is already traversing the shipped sample.
  await page.getByRole('slider', { name: 'Speed', exact: true }).press('End')
  await expect(play).toBeVisible({ timeout: 3500 })
  const once = await page.evaluate(() => window.grainOffsets)
  expect(once[0].offset).toBe(0)
  expect(once.at(-1)!.offset).toBeGreaterThan(once[0].length - 0.55)
  expect(once.every((grain, i) => i === 0 || grain.offset >= once[i - 1].offset)).toBe(true)
  await expect.poll(() => sampleMaxPeak(page, 180)).toBeLessThan(0.001)

  await play.click()
  await expect.poll(() => page.evaluate(() => window.grainOffsets.length)).toBeGreaterThan(once.length)
  expect(await page.evaluate(i => window.grainOffsets[i].offset, once.length)).toBe(0)
  await loop.check()
  await expect.poll(() => page.evaluate((start) => {
    const replay = window.grainOffsets.slice(start)
    return replay.some((grain, i) => i > 0 && replay[i - 1].offset - grain.offset > grain.length / 2)
  }, once.length)).toBe(true)
  await expect(stop).toBeVisible()
  await stop.click()
  await expect(play).toBeVisible()
  const count = await page.evaluate(() => window.grainOffsets.length)
  await expect.poll(() => sampleMaxPeak(page, 220)).toBeLessThan(0.001)
  expect(await page.evaluate(() => window.grainOffsets.length)).toBe(count)
})
