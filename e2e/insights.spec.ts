import { expect, test } from '@playwright/test'

test('избранное переживает перезагрузку, бюджет относится ко всему комплекту', async ({ page }) => {
  await page.goto('/#/')
  const saved = page.getByRole('button', { name: /В избранное — Фильтр масляный/ })
  await saved.click()
  await page.reload()
  await page.getByRole('banner').getByRole('link', { name: 'Избранное' }).click()
  await expect(page.locator('.card')).toHaveCount(1)
  await expect(saved).toHaveAttribute('aria-pressed', 'true')
  await saved.click()
  await expect(page.getByText('Пока здесь пусто')).toBeVisible()

  await page.goto('/#/')
  await page.getByRole('searchbox').fill('замена масла до 3500')
  await page.getByRole('button', { name: 'Найти деталь' }).click()
  await expect(page.getByText(/стоят больше указанной суммы/)).toBeVisible()
  await expect(page.locator('.card')).toHaveCount(0)
})

test('комплект, самовывоз и отмена отражаются в отчёте', async ({ page }) => {
  test.setTimeout(100_000)
  await page.goto('/#/')
  await page.getByRole('link', { name: /Замена масла до/ }).click()
  await expect(page.locator('.card')).toHaveCount(2)
  await expect(page.locator('.match')).toContainText(/3\s?730/)
  await page.getByRole('button', { name: 'Добавить комплект' }).click()
  await expect(page.locator('.cart-item')).toHaveCount(2)
  await page.getByRole('link', { name: 'Оформить заказ' }).click()
  await page.getByRole('button', { name: 'Заполнить пример' }).click()
  await page.getByRole('radio', { name: /Самовывоз/ }).check()
  await page.getByRole('button', { name: 'Оформить заказ' }).click()
  await expect(page.getByTestId('order-id')).toBeVisible()

  await page.goto('/#/analytics')
  const kpis = page.locator('.an-summary dd')
  await expect(kpis).toHaveText(['3 730 ₽', '1', '3 730 ₽', '2'])
  await page.getByRole('link', { name: /Подтвердить/ }).click()
  await expect(page).toHaveURL(/orders\?status=new&days=7/)
  await page.getByRole('button', { name: 'Отменить', exact: true }).click()
  await expect(page.locator('.flow-notice')).toBeVisible()
  await page.getByRole('link', { name: 'Аналитика заказов', exact: true }).click()
  await expect(kpis).toHaveText(['0 ₽', '0', '—', '0'])
  await expect(page.locator('.an-outcomes')).toContainText(/Отменено\s*1/)
})

test('пример отчёта изолирован, экспорт обезличен, при сбое сервера сумма остаётся видимой', async ({
  page,
}) => {
  const calls: string[] = []
  let offline = false
  await page.route('**/api/orders', async (route) => {
    calls.push(route.request().method())
    if (offline) return route.fulfill({ status: 503 })
    return route.fulfill({
      json: {
        orders: [
          {
            status: 'new',
            createdAt: new Date().toISOString(),
            total: 480,
            customer: { name: 'Buyer', email: 'buyer@example.com' },
            items: [{ productId: 2, quantity: 1, title: 'Фильтр', lineTotal: 480 }],
          },
        ],
      },
    })
  })
  await page.goto('/#/analytics?example=1')
  await expect(page.getByText('Пример данных')).toBeVisible()
  await page.getByRole('button', { name: '30 дней' }).click()
  await expect(page.locator('.an-summary dd').first()).toBeVisible()
  expect(calls).toEqual([])
  await page.getByRole('button', { name: 'Закрыть пример' }).click()
  const total = page.locator('.an-summary dd').first()
  await expect(total).toHaveText('480 ₽')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Экспорт CSV' }).click()
  const file = await download
  const stream = await file.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const csv = Buffer.concat(chunks).toString('utf8')
  expect(csv).toContain(';480;')
  expect(csv).not.toMatch(/buyer|@|Пример данных/i)
  offline = true
  await page.getByRole('button', { name: 'Обновить', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('последней успешной загрузки')
  await expect(total).toHaveText('480 ₽')
  expect(calls.every((method) => method === 'GET')).toBe(true)
})
