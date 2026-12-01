import { expect, test } from '@playwright/test'

test('the embedded React example loads and plays from the docs origin', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('examples/react-integration')
  const demo = page.frameLocator('iframe[title*="React"]')
  const clip = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/ez-web-audio/audio/click.mp3' && response.ok())
  await demo.getByRole('button', { name: 'Play Click' }).click()
  await clip
  await demo.getByRole('button', { name: 'Play A4 Sawtooth' }).click()
  await demo.getByRole('button', { name: 'Stop' }).click()
  await expect(demo.getByRole('button', { name: 'Play A4 Sawtooth' })).toBeVisible()
  expect(errors).toEqual([])
})
