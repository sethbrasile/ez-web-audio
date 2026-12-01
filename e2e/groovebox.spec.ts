import { expect, test } from '@playwright/test'
import { sampleMaxPeak } from './audio-meter'

test('homepage plays on intent and carries edits into a shareable two-bar pattern', async ({ page, context }) => {
  const audioRequests: string[] = []
  page.on('request', (req) => {
    if (/\/audio\/.*\.(?:wav|mp3|js)(?:\?|$)/.test(req.url()))
      audioRequests.push(req.url())
  })
  await page.goto('./', { waitUntil: 'networkidle' })
  const box = page.getByRole('region', { name: 'Groovebox' })
  await expect(box.getByRole('button', { name: 'Kick step 16', exact: true })).toBeVisible()
  expect(audioRequests).toEqual([])
  await box.getByRole('radio', { name: 'Boom Bap' }).click()
  const cell = box.getByRole('button', { name: 'Kick step 2', exact: true })
  const edited = (await cell.getAttribute('aria-pressed')) === 'true' ? 'false' : 'true'
  await cell.click()
  await box.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => sampleMaxPeak(page, 500)).toBeGreaterThan(0.05)
  await box.getByRole('link', { name: 'Open full groovebox' }).click()
  await expect(page).toHaveURL(/\/examples\/groovebox(?:\.html)?#gb=/)
  await expect(cell).toHaveAttribute('aria-pressed', edited)
  await expect(box.getByRole('button', { name: 'Kick step 32' })).toBeVisible()
  const secondBar = box.getByRole('button', { name: 'Clap step 31' })
  await secondBar.click()
  const value = await secondBar.getAttribute('aria-pressed')
  await box.getByRole('button', { name: 'Share', exact: true }).click()
  const copy = await context.newPage()
  await copy.goto(page.url())
  await expect(copy.getByRole('button', { name: 'Clap step 31' })).toHaveAttribute('aria-pressed', value!)
})

test('presets produce signal, muted lanes go quiet, and Stop releases the mix', async ({ page }) => {
  await page.goto('examples/groovebox')
  const box = page.getByRole('region', { name: 'Groovebox' })
  await box.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => box.getAttribute('data-current-step')).toMatch(/^(?:[1-9]|[12]\d|3[01])$/)
  for (const name of ['House', 'Boom Bap', 'Breaks']) {
    await box.getByRole('radio', { name }).click()
    const peak = await sampleMaxPeak(page, 2400)
    expect(peak, name).toBeGreaterThan(0.05)
    expect(peak, name).toBeLessThanOrEqual(0.985)
    await test.info().attach(`${name} output peak`, { body: String(peak), contentType: 'text/plain' })
  }
  for (const mute of await box.getByRole('button', { name: /^Mute / }).all())
    await mute.click()
  await expect.poll(() => sampleMaxPeak(page, 500)).toBeLessThan(0.005)
  await box.getByRole('button', { name: 'Mute Kick' }).click()
  await expect.poll(() => sampleMaxPeak(page, 700)).toBeGreaterThan(0.05)
  await box.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(box).toHaveAttribute('data-current-step', '-1')
  await expect.poll(() => sampleMaxPeak(page, 500)).toBeLessThan(0.005)
})
