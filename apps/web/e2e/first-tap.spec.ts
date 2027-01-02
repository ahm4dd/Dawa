import { expect } from '@playwright/test'

import { atRest, open, pick, test, textsIn } from './helpers'

test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

// A finger and a mouse are different: with a finger, the browser delivers the tap a moment later.
for (const hasTouch of [true, false]) {
  test(`NFR-USE-01 the first tap after opening the page counts: touch ${hasTouch}`, async ({
    browser,
  }) => {
    const text = textsIn('en')
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', 'en'),
      open(browser, '/pharmacy/1/requests', 'en', { hasTouch, isMobile: hasTouch }),
    ])
    const sent: string[] = []
    one.on('request', (request) => {
      if (request.url().endsWith('/responses')) sent.push(request.url())
    })
    await pick(patient, 'Salbutamol')
    await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
    const available = one.getByRole('button', { name: text('staff.available'), exact: true })
    await expect(available).toBeVisible()
    // Nobody has touched this page yet, so it still says that it is silent.
    const notice = one.getByText(text('sound.blocked'))
    await expect(notice).toBeVisible()

    await (hasTouch ? available.tap() : available.click())
    await expect(one.getByText(text('staff.answered'))).toBeVisible()
    expect(sent).toHaveLength(1)
    await expect(patient.getByRole('button', { name: text('patient.reserve') })).toBeVisible()
    // The touch has switched the sound on.
    await expect(notice).toBeHidden()
  })
}

test('the notice about the sound moves nothing under a finger', async ({ browser }) => {
  const text = textsIn('en')
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1/requests', 'en', { hasTouch: true, isMobile: true }),
  ])
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  const available = one.getByRole('button', { name: text('staff.available'), exact: true })
  const earlier = one.getByRole('link', { name: text('earlier.title') })
  const notice = one.getByText(text('sound.blocked'))
  await expect(available).toBeVisible()
  await expect(notice).toBeVisible()
  await atRest(one)
  const before = [await available.boundingBox(), await earlier.boundingBox()]
  // At exact moments, because a computer on GitHub is slower than a finger.
  await one.clock.install()
  await one.clock.pauseAt(Date.now() + 60_000)
  await one.getByRole('heading', { name: text('staff.requests') }).tap()
  await one.clock.runFor(400)
  expect([await available.boundingBox(), await earlier.boundingBox()]).toEqual(before)
  await one.clock.resume()
  await expect(notice).toBeHidden()
  // What waits for an answer stays where it is, also when the notice has left.
  expect(await available.boundingBox()).toEqual(before[0])
})
