import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, SCREENSHOTS, tab, test } from './helpers'

import type { Page } from '@playwright/test'

/** The later pages of a patient, among them the settings. */
const LATER = '**/assets/later-*.js'
const SOURCES = '**/assets/sources-page-*.js'

/** The page is there, but showing it fails. */
async function breakSources(page: Page): Promise<void> {
  await page.route(SOURCES, async (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "export const SourcesPage = () => { throw new Error('technical words') }",
    }),
  )
}

for (const language of languages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`NFR-USE-04 a crashed page helps: ${language}, ${colorScheme}`, async ({ browser }) => {
      const texts = messagesIn(language)
      const page = await open(browser, '/', language, { colorScheme })
      await breakSources(page)
      await page.goto('/sources')
      await expect(page.getByRole('alert')).toHaveText(texts['crash.text'])
      await expect(page.getByText('technical words')).toHaveCount(0)
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-crash-${colorScheme}.png` })

      await page.unroute(SOURCES)
      await page.getByRole('button', { name: texts['crash.again'] }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts['sources.title'])
    })
  }
}

test('NFR-USE-04 from a crashed page to the start', async ({ browser }) => {
  const texts = messagesIn('en')
  const page = await open(browser, '/', 'en')
  await breakSources(page)
  await page.goto('/sources')
  await page.getByRole('link', { name: texts['crash.start'] }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('NFR-USE-04 a page that cannot be loaded leaves the tabs usable', async ({ browser }) => {
  const texts = messagesIn('en')
  const page = await open(browser, '/', 'en')
  await page.route(LATER, async (route) => route.abort())
  await page.goto('/patient/settings')
  await expect(page.getByRole('alert')).toHaveText(texts['crash.text'])
  await atRest(page)
  await expectToFit(page)
  await page.screenshot({ path: `${SCREENSHOTS}/en-crash-tabs.png` })
  await tab(page, texts['patient.find']).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts['patient.choose'])
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('NFR-USE-04 without a connection, a new page says so and Dawa stays open', async ({
  browser,
}) => {
  const texts = messagesIn('en')
  const page = await open(browser, '/', 'en')
  // The app fetches its later pages in the background. The connection is lost before they arrive.
  const { promise: lost, resolve: lose } = Promise.withResolvers<null>()
  await page.route(LATER, async (route) => {
    await lost
    await route.abort()
  })
  await page.goto('/patient/find')
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.context().setOffline(true)
  lose(null)
  await tab(page, texts['settings.title']).click()
  const alert = page.getByRole('alert').filter({ hasText: texts['crash.offline'] })
  await expect(alert).toBeVisible()
  const again = page.getByRole('button', { name: texts['crash.again'] })
  await expect(again).toHaveCount(0)

  // Back online, the page comes as soon as it is opened once more, and nothing is lost.
  await page.unroute(LATER)
  await page.context().setOffline(false)
  await expect(again).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: texts['crash.back'] })).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.dataset['stays'] = 'yes'
  })
  await tab(page, texts['patient.find']).click()
  await tab(page, texts['settings.title']).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts['settings.title'])
  await expect(page.locator('html')).toHaveAttribute('data-stays', 'yes')
})
