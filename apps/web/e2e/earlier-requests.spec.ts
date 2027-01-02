import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'

import {
  foundMedicines,
  KEY_HEADER,
  patientRequestList,
  pharmacyRequestList,
  registeredPharmacyList,
} from '@dawa/contracts'
import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  menuAtRest,
  open,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'

import type { Answer, AskBody, EarlierRequests, EarlierSearch } from '@dawa/contracts'
import type { APIRequestContext, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await atRest(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` })
}

const AS_PHARMACY = { 'x-demo-as': 'pharmacy:1' }

const medicineId = async (request: APIRequestContext, text: string): Promise<string> => {
  const headers = { 'x-demo-as': 'admin' }
  const response = await request.get('/v1/medicines', { params: { text }, headers })
  return foundMedicines.parse(await response.json()).medicines[0]?.id ?? ''
}

/** A new patient asks, the first pharmacy answers, and the patient closes it. Gives the reference. */
async function asked(
  request: APIRequestContext,
  line: AskBody['lines'][number],
  { answer, stays = false }: { readonly answer?: Answer; readonly stays?: boolean } = {},
): Promise<string> {
  const as = { 'x-demo-as': `patient:${randomUUID()}` }
  const send = async (path: string, headers: Record<string, string>, data: unknown = {}) => {
    const response = await request.post(path, {
      data,
      headers: { ...headers, [KEY_HEADER]: randomUUID() },
    })
    // The answer says why it was refused.
    expect(response.ok() ? '' : await response.text()).toBe('')
  }
  await send('/v1/requests', as, { lines: [line] })
  const own = await request.get('/v1/requests', { headers: as })
  const [created] = patientRequestList.parse(await own.json())
  if (answer) {
    const all = registeredPharmacyList.parse(
      await (await request.get('/v1/pharmacies', { headers: { 'x-demo-as': 'admin' } })).json(),
    )
    const path = `/v1/pharmacies/${all[0]?.id}/broadcasts`
    const board = await request.get(path, { headers: AS_PHARMACY })
    const [newest] = pharmacyRequestList.parse(await board.json())
    const answers = newest?.lines.map(({ id }) => ({ lineId: id, answer }))
    await send(`${path}/${newest?.id}/responses`, AS_PHARMACY, { answers })
  }
  if (!stays) await send(`/v1/requests/${created?.id}/close`, as)
  return created?.reference ?? ''
}

for (const [index, language] of languages.entries()) {
  const colorScheme = index === 1 ? 'dark' : 'light'
  test(`FR-RSP-015 staff find earlier requests: ${language}`, async ({ browser, request }) => {
    const text = textsIn(language)
    const metformin = await medicineId(request, 'metformin')
    const insulin = await medicineId(request, 'insulin glargine')
    const first = await asked(request, { medicineId: metformin, packs: 2 }, { answer: 'available' })
    await asked(request, { medicineId: insulin, packs: 1 }, { answer: 'unavailable' })
    await asked(request, {
      typed: { name: 'زۆرڤاکیل', strength: '20 mg', form: null },
      packs: 1,
    })
    const waiting = await asked(request, { medicineId: metformin, packs: 1 }, { stays: true })

    const staff = await open(browser, '/pharmacy/1/requests', language, { colorScheme })
    await staff.getByRole('link', { name: text('earlier.title') }).click()
    await expect(staff.getByText(text('earlier.period', { days: 30 }))).toBeVisible()
    const rows = staff.locator('main article.row')
    await expect(rows).toHaveCount(3)
    // The page belongs to this tab.
    await expect(tab(staff, text('staff.requests'))).toHaveAttribute('aria-current', 'page')
    await shot(staff, `${language}-earlier-requests-1-all`)

    const search = staff.getByLabel(text('earlier.search'), { exact: true })
    await search.fill('metfor')
    await expect(rows).toHaveCount(1)
    // A screen reader hears that something has come.
    await expect(staff.getByRole('status').getByText(text('earlier.found'))).toBeAttached()
    await expect(rows).toContainText(text('staff.available'))
    await expect(rows).toContainText(first)
    await search.fill(first.slice(2).toLowerCase())
    await expect(rows).toHaveCount(1)
    // Typed with the letters of an Arabic keyboard.
    await search.fill('زورڤاكيل')
    await expect(rows).toContainText(text('typed.mark'))
    await expect(rows).toContainText(text('earlier.noAnswer'))
    await shot(staff, `${language}-earlier-requests-2-typed`)
    // An open one is not here, and the page says where it is.
    await search.fill(waiting)
    await expect(staff.getByText(text('earlier.none'))).toBeVisible()
    await shot(staff, `${language}-earlier-requests-3-none`)
    await search.fill('metfornin')
    await expect(staff.getByText(text('find.similar'))).toBeVisible()

    await search.fill('')
    await staff.getByRole('button', { name: text('earlier.answer') }).click()
    await menuAtRest(staff)
    await expectContrast(staff)
    await staff.getByRole('menuitemradio', { name: text('earlier.hadNot'), exact: true }).click()
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(text('staff.unavailable'))
    await shot(staff, `${language}-earlier-requests-4-filter`)

    // What somebody looks for stands nowhere.
    await search.fill('metfor')
    await expect(rows).toHaveCount(0)
    const kept = await staff.evaluate(() =>
      JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }]),
    )
    expect(kept).not.toContain('metfor')
    await staff.getByRole('link', { name: text('app.back'), exact: true }).click()
    await expect(staff.getByRole('heading', { name: text('staff.requests') })).toBeVisible()
  })
}

test('FR-RSP-015 more come when somebody asks, and a broken connection is said', async ({
  browser,
  request,
}) => {
  const text = textsIn('en')
  await asked(request, { medicineId: await medicineId(request, 'metformin'), packs: 1 })
  const staff = await open(browser, '/pharmacy/1/requests/earlier', 'en')
  const rows = staff.locator('main article.row')
  await expect(rows).toHaveCount(1)
  // Nobody can ask 70 times in a test, so the answers of the server are made from the real one.
  const searches: EarlierSearch[] = []
  let isBroken = false
  await staff.route('**/broadcasts/search', async (route) => {
    const body = route.request().postDataJSON() as EarlierSearch
    searches.push(body)
    if (isBroken) return route.abort()
    const response = await route.fetch({ postData: '{}' })
    const answer = (await response.json()) as EarlierRequests
    const [one] = answer.requests
    const count = body.before === undefined ? 50 : 20
    const requests = Array.from({ length: one ? count : 0 }, () => ({ ...one, id: randomUUID() }))
    return route.fulfill({ json: { ...answer, requests } })
  })
  await staff.reload()
  await expect(rows).toHaveCount(50)
  const more = staff.getByRole('button', { name: text('history.more') })
  isBroken = true
  await more.click()
  await expect(staff.getByRole('alert')).toBeVisible()
  await expect(rows).toHaveCount(50)
  isBroken = false
  await more.click()
  await expect(rows).toHaveCount(70)
  await expect(more).toHaveCount(0)
  await expect(staff.getByRole('alert')).toHaveCount(0)
  expect(searches.filter(({ before }) => before !== undefined).length).toBeGreaterThan(1)
})
