import { expect, test } from '@playwright/test'

const fixtureNames = ['vanilla', 'react', 'vue', 'native-web-audio', 'howler', 'tone']

for (const fixture of fixtureNames) {
  test(`${fixture}: first intent, ownership cleanup, and graduation stay observable`, async ({ page }) => {
    await page.goto(`/${fixture}/`)

    await expect(page.getByTestId('audio-intent')).toBeVisible()
    await expect(page.getByTestId('generic-init')).toHaveCount(0)
    await page.getByTestId('audio-intent').click()
    await expect(page.getByTestId('journey-state')).toContainText('intent: handled')

    await page.getByTestId('overlap').click()
    await expect(page.getByTestId('journey-state')).toContainText('overlaps: 3')

    await page.getByTestId('mute').click()
    await page.getByTestId('volume').fill('0.25')
    await expect(page.getByTestId('journey-state')).toContainText('global: current+future')

    await page.getByTestId('graduate').click()
    await expect(page.getByTestId('journey-state')).toContainText('graduation: resource-preserved')

    await page.getByTestId('leave-route').click()
    await expect(page.getByTestId('journey-state')).toContainText('cleanup: complete')
  })
}
