import type { Page } from '@playwright/test'

export async function sampleMaxPeak(page: Page, ms = 3000, trigger?: () => Promise<void>): Promise<number> {
  // Return the handle only after registering the capture listener. With two
  // simultaneous protocol calls, mouse.down() could beat listener setup.
  const measurement = await page.evaluateHandle(({ duration, onPointerDown }) => {
    async function sample(): Promise<number> {
      if (onPointerDown) {
        await new Promise<void>((resolve) => {
          window.addEventListener('pointerdown', () => resolve(), { capture: true, once: true })
        })
      }
      const meter = window as unknown as { __EZ_DEMO_PEAK__?: () => number }
      if (!meter.__EZ_DEMO_PEAK__)
        throw new Error('Demo audio meter is unavailable')
      let max = 0
      const end = performance.now() + duration
      while (performance.now() < end) {
        max = Math.max(max, meter.__EZ_DEMO_PEAK__())
        await new Promise(r => requestAnimationFrame(r))
      }
      return max
    }
    return { peak: sample() }
  }, { duration: ms, onPointerDown: Boolean(trigger) })
  try {
    await trigger?.()
    return await measurement.evaluate(({ peak }) => peak)
  }
  finally {
    await measurement.dispose()
  }
}
