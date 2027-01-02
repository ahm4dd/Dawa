import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, SCREENSHOTS, test } from './helpers'

test('OE-01 the browser finds the name and the icons', async ({ request, page }) => {
  await page.goto('/')
  const link = await page.locator('link[rel="manifest"]').getAttribute('href')
  const answer = await request.get(link ?? '')
  expect(answer.headers()['content-type']).toContain('application/manifest+json')
  const manifest = (await answer.json()) as {
    display: string
    icons: { src: string; sizes: string }[]
  }
  expect(manifest.display).toBe('standalone')
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  const icons = [...manifest.icons, { src: apple ?? '', sizes: '180x180' }]
  const sizes = await page.evaluate(
    async (sources) =>
      Promise.all(
        sources.map(async (source) => {
          const image = new Image()
          image.src = source
          await image.decode()
          return `${image.naturalWidth}x${image.naturalHeight}`
        }),
      ),
    icons.map(({ src }) => src),
  )
  expect(sizes).toEqual(icons.map((icon) => icon.sizes))
})

for (const language of languages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`OE-01 the steps to install: ${language}, ${colorScheme}`, async ({ browser }) => {
      const texts = messagesIn(language)
      const page = await open(browser, '/pharmacy/1/settings', language, { colorScheme })
      await page.getByRole('button', { name: texts['install.title'] }).click()
      const sheet = page.getByRole('dialog', { name: texts['install.title'] })
      await expect(sheet.getByRole('listitem')).toHaveText([
        texts['install.other1'],
        texts['install.other2'],
        texts['install.last'],
      ])
      await expect(sheet).toContainText(texts['install.missing'])
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-install-${colorScheme}.png` })
    })
  }
}

test('OE-01 an iPhone has its own steps', async ({ browser }) => {
  const texts = messagesIn('ar')
  const page = await open(browser, '/patient/settings', 'ar', {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
  })
  await page.getByRole('button', { name: texts['install.title'] }).click()
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveText([
    texts['install.apple1'],
    texts['install.apple2'],
    texts['install.last'],
  ])
  await atRest(page)
  await expectToFit(page)
  await page.screenshot({ path: `${SCREENSHOTS}/ar-install-iphone.png` })
})

test('OE-01 one tap where the browser asks by itself, and nothing once it is installed', async ({
  browser,
}) => {
  const texts = messagesIn('en')
  const page = await open(browser, '/patient/settings', 'en')
  const row = page.getByRole('button', { name: texts['install.title'] })
  await expect(row).toBeVisible()
  await page.evaluate(() => {
    const question = new Event('beforeinstallprompt', { cancelable: true })
    // Its title says that it was asked.
    dispatchEvent(Object.assign(question, { prompt: () => (document.title = 'asked') }))
  })
  await row.click()
  await expect(page).toHaveTitle('asked')
  // The question works once. Without a new one, the steps help.
  await row.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')))
  await expect(row).toHaveCount(0)
})
