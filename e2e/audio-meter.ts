import type { Page } from '@playwright/test'

export async function sampleMaxPeak(page: Page, ms = 3000, onPointerDown = false): Promise<number> {
  return page.evaluate(async ({ duration, onPointerDown }) => {
    if (onPointerDown) {
      await new Promise<void>((resolve) => {
        window.addEventListener('pointerdown', () => resolve(), { capture: true, once: true })
      })
    }
    const read = (window as unknown as { __EZ_DEMO_PEAK__?: () => number }).__EZ_DEMO_PEAK__
    if (!read)
      throw new Error('Demo audio meter is unavailable')
    let max = 0
    const end = performance.now() + duration
    while (performance.now() < end) {
      const p = read()
      if (p > max)
        max = p
      await new Promise(r => requestAnimationFrame(r))
    }
    return max
  }, { duration: ms, onPointerDown })
}
