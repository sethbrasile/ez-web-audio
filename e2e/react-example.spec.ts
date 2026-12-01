import { expect, test } from '@playwright/test'

test('the embedded React example loads and plays from the docs origin', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('examples/react-integration')
  const demo = page.frameLocator('iframe[title*="React"]')
  const sampleUrl = new URL('/ez-web-audio/audio/click.mp3', page.url()).href
  const clip = page.waitForResponse(response => response.url() === sampleUrl && response.ok())
  await demo.getByRole('button', { name: 'Play Click' }).click()
  await clip
  await demo.getByRole('button', { name: 'Play A4 Sawtooth' }).click()
  await demo.getByRole('button', { name: 'Stop' }).click()
  await expect(demo.getByRole('button', { name: 'Play A4 Sawtooth' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the React sample button displays a download failure and retries on the next click', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/audio/click.mp3', route => route.fulfill({ status: 503, body: 'Unavailable' }), { times: 1 })
  await page.goto('examples/react-integration')
  const demo = page.frameLocator('iframe[title*="React"]')
  const play = demo.getByRole('button', { name: 'Play Click' })
  await play.click()
  await expect(demo.getByRole('alert')).toBeVisible()
  const retry = page.waitForResponse(response => response.url().endsWith('/audio/click.mp3') && response.ok())
  await play.click()
  await retry
  await expect(demo.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})
