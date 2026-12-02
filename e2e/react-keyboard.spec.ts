import { expect, test } from '@playwright/test'

test('releasing the first key while the synth loads leaves only the held note sounding', async ({ page }) => {
  await page.goto('examples/react-integration')
  const app = page.frameLocator('iframe[title*="React"]')
  // Give the iframe a user gesture so the real AudioContext can run.
  await app.getByRole('heading', { name: 'usePolySynth — mini keyboard' }).click()

  const starts = await app.locator('.keyboard').evaluate(async (keyboard) => {
    const [first, second] = keyboard.querySelectorAll('button')
    const started: number[] = []
    const scheduled = new WeakMap<AudioParam, number>()
    const setValue = AudioParam.prototype.setValueAtTime
    AudioParam.prototype.setValueAtTime = function (value, when) {
      scheduled.set(this, value)
      return setValue.call(this, value, when)
    }
    const start = OscillatorNode.prototype.start
    let firstStart!: () => void
    const startedPlaying = new Promise<void>((resolve) => {
      firstStart = resolve
    })
    OscillatorNode.prototype.start = function (when?: number) {
      started.push(scheduled.get(this.frequency) ?? this.frequency.value)
      start.call(this, when)
      firstStart()
    }

    const press = (key: Element, type: string) => key.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }))
    try {
      // A quick tap followed by a new press with the same pointer ID. All
      // three events occur before the initial factory promise can settle.
      press(first, 'pointerdown')
      press(first, 'pointerup')
      press(second, 'pointerdown')
      await startedPlaying
      await new Promise(requestAnimationFrame)
      press(second, 'pointerup')
      return started
    }
    finally {
      AudioParam.prototype.setValueAtTime = setValue
      OscillatorNode.prototype.start = start
    }
  })
  expect(starts).toHaveLength(1)
  expect(starts[0]).toBeCloseTo(329.63, 1) // E4, the held second key
})
